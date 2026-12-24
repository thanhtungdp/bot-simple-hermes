import { accounts, sessions, settings, signIns, users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { startFakeSmtp } from '../../../test/fake-smtp'
import { createHarness, type Harness } from '../../../test/harness'
import { addPassword } from './credentials'
import { createEmailQuota } from './email-quota'
import { readMicrosoftEmail } from './providers'

const ORIGIN = 'https://simple.test'
const TENANT = '11111111-2222-4333-8444-555555555555'
const PASSWORD = 'mat-khau-du-dai'

let h: Harness
let smtp: Awaited<ReturnType<typeof startFakeSmtp>>
let person: Awaited<ReturnType<Harness['createUser']>>['user']
beforeAll(async () => {
  smtp = await startFakeSmtp()
  h = await createHarness({
    GOOGLE_CLIENT_ID: 'ma-google',
    GOOGLE_CLIENT_SECRET: 'khoa-google',
    MICROSOFT_CLIENT_ID: 'ma-microsoft',
    MICROSOFT_CLIENT_SECRET: 'khoa-microsoft',
    MICROSOFT_TENANT_ID: TENANT,
  })
  const { token } = await h.createUser('owner')
  const mail = { host: '127.0.0.1', port: smtp.port, username: '', from: 'simple@congty.vn' }
  expect((await h.call(token, 'POST', '/v1/mail', mail)).status).toBe(200)
})
beforeEach(async () => {
  person = (await h.createUser('member')).user
  await h.services.db.transaction((tx) => addPassword(tx, person.id, PASSWORD))
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  await h.services.db.delete(settings)
  await h.close()
  await smtp.close()
})

let address = 0
const post = (url: string, payload: object) =>
  h.app.inject({
    method: 'POST',
    url,
    payload,
    headers: { origin: ORIGIN },
    // Mỗi lần gọi một địa chỉ, để giới hạn theo máy không xen vào bài thử khác.
    remoteAddress: `10.0.${address >> 8}.${address++ & 255}`,
  })
type Response = Awaited<ReturnType<typeof post>>
const cookieOf = (response: Response) =>
  response.cookies.map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join('; ')
const whoIs = async (response: Response) =>
  (await h.app.inject({ url: '/v1/me', headers: { cookie: cookieOf(response) } })).json().id
const history = () =>
  h.services.db
    .select({ outcome: signIns.outcome, method: signIns.method })
    .from(signIns)
    .where(eq(signIns.userId, person.id))
    .orderBy(signIns.id)

async function receiveCode(email = person.email) {
  const count = smtp.mails.length
  expect((await post('/auth/code', { email })).statusCode).toBe(200)
  await expect.poll(() => smtp.mails.length).toBe(count + 1)
  const code = smtp.mails[count]?.match(/Subject: .*?(\d{6})/)?.[1]
  if (!code) throw new Error('Thư không có mã')
  return code
}

/** Đi trọn một vòng, chỉ thay phần máy chủ của Google hoặc Microsoft. */
async function goThrough(provider: 'google' | 'microsoft', profile: object, next = '/c/abc') {
  const start = await post('/auth/sign-in/social', { provider, next })
  expect(start.statusCode).toBe(200)
  const url = new URL(start.json().url)
  const claims = { nonce: url.searchParams.get('nonce') ?? undefined, ...profile }
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      access_token: 'khoa-truy-cap',
      refresh_token: 'khoa-lam-moi',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: `${part({ alg: 'RS256' })}.${part(claims)}.x`,
    }),
  )
  const back = await h.app.inject({
    url: `/auth/callback/${provider}?code=abc&state=${url.searchParams.get('state')}`,
    headers: { cookie: cookieOf(start) },
  })
  return { url, back }
}

it('trang đăng nhập chỉ biết những nơi đã cấu hình', async () => {
  const { body } = await h.call(undefined, 'GET', '/v1/organization')
  expect(body.providers).toEqual(['google', 'microsoft'])
  const bare = await createHarness({ GOOGLE_CLIENT_ID: 'thieu-khoa' })
  expect((await bare.call(undefined, 'GET', '/v1/organization')).body.providers).toEqual([])
  const refused = await bare.app.inject({
    method: 'POST',
    url: '/auth/sign-in/social',
    payload: { provider: 'google' },
    headers: { origin: ORIGIN },
  })
  expect(refused.statusCode).toBe(404)
  await bare.close()
})

it('vào bằng mã, giữ nguyên mật khẩu và phiên cũ, mã chỉ dùng một lần', async () => {
  const old = await post('/auth/sign-in/email', { email: person.email, password: PASSWORD })
  const code = await receiveCode()
  const entered = await post('/auth/sign-in/email-otp', { email: person.email, otp: code })
  expect(entered.statusCode).toBe(200)
  expect(await whoIs(entered)).toBe(person.id)
  expect(await whoIs(old)).toBe(person.id)
  const again = await post('/auth/sign-in/email-otp', { email: person.email, otp: code })
  expect(again.statusCode).toBe(400)
  const { email } = person
  expect((await post('/auth/sign-in/email', { email, password: PASSWORD })).statusCode).toBe(200)
  expect(await history()).toEqual([
    { outcome: 'ok', method: 'password' },
    { outcome: 'ok', method: 'code' },
    { outcome: 'wrongCode', method: 'code' },
    { outcome: 'ok', method: 'password' },
  ])
})

it('sai mã ba lần thì mã đúng cũng hết dùng được, log không có mã', async () => {
  const code = await receiveCode()
  const wrong = code === '000000' ? '111111' : '000000'
  const enter = async (otp: string) =>
    (await post('/auth/sign-in/email-otp', { email: person.email, otp })).statusCode
  for (let i = 0; i < 3; i++) expect(await enter(wrong)).toBe(400)
  expect(await enter(code)).toBe(403)
  expect(h.lines.join('')).not.toContain(code)
})

it('email lạ nhận câu trả lời y hệt và không có thư', async () => {
  const count = smtp.mails.length
  const known = await post('/auth/code', { email: person.email })
  const stranger = await post('/auth/code', { email: 'khong-co@congty.vn' })
  expect([stranger.statusCode, stranger.json()]).toEqual([known.statusCode, known.json()])
  await expect.poll(() => smtp.mails.length).toBe(count + 1)
  expect(smtp.mails.at(-1)).not.toContain('khong-co')
})

it('mỗi email chỉ nhận vài thư trong 15 phút', async () => {
  for (let i = 0; i < 5; i++) await post('/auth/code', { email: 'lam-phien@congty.vn' })
  expect((await post('/auth/code', { email: 'LAM-PHIEN@congty.vn' })).statusCode).toBe(429)
  expect((await post('/auth/forgot', { email: 'lam-phien@congty.vn' })).statusCode).toBe(429)
  let now = 0
  const allow = createEmailQuota(() => now)
  for (let i = 0; i < 5; i++) expect(allow('a')).toBe(true)
  expect(allow('a')).toBe(false)
  now = 16 * 60_000
  expect(allow('a')).toBe(true)
})

it('Google trùng email thì vào đúng tài khoản, về đúng trang, không giữ khóa của Google', async () => {
  const profile = { sub: 'g-1', email: person.email.toUpperCase(), email_verified: true, name: 'X' }
  const { url, back } = await goThrough('google', profile)
  expect(url.host).toBe('accounts.google.com')
  expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback/google`)
  expect([back.statusCode, back.headers.location]).toEqual([302, `${ORIGIN}/c/abc`])
  expect(await whoIs(back)).toBe(person.id)
  const rows = await h.services.db.select().from(accounts).where(eq(accounts.userId, person.id))
  expect(rows).toHaveLength(2)
  expect(rows.find((row) => row.providerId === 'google')).toMatchObject({
    accessToken: null,
    refreshToken: null,
    idToken: null,
  })
  // Lần sau nhận ra ngay, và tên trong Simple vẫn giữ nguyên.
  expect(await whoIs((await goThrough('google', profile)).back)).toBe(person.id)
  const [kept] = await h.services.db.select().from(users).where(eq(users.id, person.id))
  expect(kept?.name).toBe(person.name)
  expect(await history()).toEqual([
    { outcome: 'ok', method: 'google' },
    { outcome: 'ok', method: 'google' },
  ])
})

it('chưa có tài khoản, email chưa xác nhận hoặc bị khóa thì về trang đăng nhập kèm lý do', async () => {
  const reason = async (profile: object, provider: 'google' | 'microsoft' = 'google') => {
    const { back } = await goThrough(provider, profile)
    const { pathname, searchParams } = new URL(back.headers.location ?? '', ORIGIN)
    expect(pathname).toBe('/login')
    return searchParams.get('error')
  }
  const { email, id } = person
  const count = async () => (await h.services.db.select({ id: users.id }).from(users)).length
  const before = await count()
  expect(await reason({ sub: 'g-2', email: 'nguoi-la@x.vn', email_verified: true })).toBe(
    'signup_disabled',
  )
  expect(await count()).toBe(before)
  expect(await reason({ sub: 'g-3', email, email_verified: false })).toBe('account_not_linked')
  expect(await reason({ oid: 'm-1', tid: crypto.randomUUID(), email }, 'microsoft')).toBe(
    'account_not_linked',
  )
  await h.services.db.update(users).set({ disabledAt: new Date() }).where(eq(users.id, id))
  expect(await reason({ sub: 'g-4', email, email_verified: true })).toBe('account_disabled')
  expect(await h.services.db.select().from(sessions).where(eq(sessions.userId, id))).toEqual([])
  expect((await history()).at(-1)).toEqual({ outcome: 'disabled', method: 'google' })
})

it('Microsoft của đúng công ty thì vào được', async () => {
  const { url, back } = await goThrough('microsoft', {
    oid: 'm-2',
    tid: TENANT,
    preferred_username: person.email,
  })
  expect(url.pathname).toContain(TENANT)
  expect(url.searchParams.get('scope')).toBe('openid profile email')
  expect(await whoIs(back)).toBe(person.id)
})

it('chỉ tin email Microsoft khi biết chắc chủ của nó', () => {
  const email = 'a@b.vn'
  const read = (profile: object, tenant = 'common') => readMicrosoftEmail(profile, tenant)
  expect(read({ tid: 'x', email })).toEqual({ email, emailVerified: false })
  expect(read({ tid: 'x', email, xms_edov: '1' }).emailVerified).toBe(true)
  expect(read({ tid: '9188040d-6c67-4c5b-b112-36a304b66dad', email }).emailVerified).toBe(true)
  expect(read({ tid: 'x', preferred_username: email })).toEqual({
    email: undefined,
    emailVerified: false,
  })
})

it('không chuyển hướng ra ngoài app và không mở đường khác của Better Auth', async () => {
  for (const next of ['https://xau.vn', '//xau.vn', '/\\xau.vn']) {
    const response = await post('/auth/sign-in/social', { provider: 'google', next })
    expect(response.statusCode).toBe(400)
  }
  for (const path of ['send-verification-otp', 'reset-password', 'verify-email']) {
    expect((await post(`/auth/email-otp/${path}`, { email: person.email })).statusCode).toBe(404)
  }
})
