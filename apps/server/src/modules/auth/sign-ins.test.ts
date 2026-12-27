import { users } from '@simple/db'
import { createTranslator, type MessageKey } from '@simple/i18n'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { clearUsers } from '../../../test/clear-users'
import { createHarness, type Harness } from '../../../test/harness'
import { operations } from '../index'
import { createSetupLink } from './one-time-links'

const ORIGIN = 'https://simple.test'
const EMAIL = 'chu@congty.vn'
const PASSWORD = 'mat-khau-du-dai'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
  await clearUsers(h.services.db)
  const { hash } = new URL(await createSetupLink(h.services.db, ORIGIN))
  const token = hash.slice(1)
  await post('/auth/setup', {
    token,
    name: 'Anh Tùng',
    email: EMAIL,
    password: PASSWORD,
    locale: 'vi',
  })
})
afterAll(() => h.close())

const post = (url: string, payload: object) => {
  const headers = { origin: ORIGIN, 'user-agent': 'Chrome Android' }
  return h.app.inject({ method: 'POST', url, payload, headers })
}
const signIn = (email: string, password: string) => post('/auth/sign-in/email', { email, password })

it('ghi lần vào được, sai mật khẩu và lần truy cập, không ghi email lạ', async () => {
  expect((await signIn(EMAIL, 'sai-mat-khau-roi')).statusCode).toBe(401)
  expect((await signIn('mat-khau-go-nham@x.vn', PASSWORD)).statusCode).toBe(401)
  const entered = await signIn(EMAIL.toUpperCase(), PASSWORD)
  expect(entered.statusCode).toBe(200)
  const cookie = entered.cookies.map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join('; ')
  const get = async (url: string) =>
    (await h.app.inject({ url, headers: { cookie, origin: ORIGIN } })).json()

  const { items } = await get('/v1/sign-ins')
  expect(items).toMatchObject([
    { outcome: 'ok', userName: 'Anh Tùng', userAgent: 'Chrome Android', ipAddress: '127.0.0.1' },
    { outcome: 'wrongPassword' },
  ])
  expect((await get(`/v1/sign-ins?before=${items[0].id}`)).items).toHaveLength(1)
  expect(JSON.stringify(items)).not.toContain('go-nham')
  const [owner] = (await get('/v1/accounts')).items
  expect(Date.parse(owner.lastSeenAt)).toBeGreaterThan(Date.now() - 60_000)
})

it('thành viên không xem được, bị đăng xuất thì phiên hết tác dụng', async () => {
  const member = await h.createUser('member', ['chat.read'])
  expect((await h.call(member.token, 'GET', '/v1/sign-ins')).status).toBe(403)
  const cookie = await h.signIn('member')
  const me = () => h.app.inject({ url: '/v1/me', headers: { cookie } })
  const { id } = (await me()).json()
  const { token } = await h.createUser('owner')
  expect((await h.call(token, 'POST', `/v1/accounts/${id}/sign-out`, {})).status).toBe(200)
  expect((await me()).statusCode).toBe(401)
  const [row] = await h.services.db.select().from(users).where(eq(users.id, id))
  expect(row?.disabledAt).toBeNull()
})

it('mọi thao tác ghi đều có tên dễ đọc trong nhật ký', () => {
  for (const { name, kind } of operations) {
    if (kind !== 'mutation') continue
    for (const locale of ['vi', 'en'] as const) {
      expect(() => createTranslator(locale)(`log.${name}` as MessageKey), name).not.toThrow()
    }
  }
})
