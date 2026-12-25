import type { Conversation } from '@simple/contracts'
import {
  pushDevices,
  pushQueue,
  pushReceipts,
  pushSubscriptions,
  sessions,
  users,
} from '@simple/db'
import { eq } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

interface Sent {
  to: string
  title: string
  body: string
  data: { url: string }
  tag?: string
  collapseId?: string
  channelId?: string
}
type Someone = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: Someone
let mai: Someone
let channel: Conversation
let calls: { url: string; body: unknown }[]
let answer: (url: string, body: unknown) => Response

const ok = (url: string, body: unknown) =>
  Response.json({
    data: url.endsWith('/send')
      ? (body as Sent[]).map(({ to }) => ({ status: 'ok', id: `ve-${to}` }))
      : {},
  })
const gone = { status: 'error', details: { error: 'DeviceNotRegistered' } }
const tokenOf = (name: string) => `ExponentPushToken[${name}]`

beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const addPhone = async ({ user }: Someone, name: string, platform: 'android' | 'ios') => {
  const [session] = await h.services.db
    .insert(sessions)
    .values({
      userId: user.id,
      token: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 60_000),
    })
    .returning()
  await h.services.db
    .insert(pushDevices)
    .values({ sessionId: session?.id ?? '', token: tokenOf(name), platform })
}

beforeEach(async () => {
  await h.jobs.drain()
  for (const table of [pushQueue, pushSubscriptions, pushDevices, pushReceipts]) {
    await h.services.db.delete(table)
  }
  calls = []
  answer = ok
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    calls.push({ url, body })
    return answer(url, body)
  })
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  await h.services.db.update(users).set({ name: 'Mai' }).where(eq(users.id, mai.user.id))
  channel = (
    await h.call(owner.token, 'POST', '/v1/conversations', {
      title: 'Kho',
      memberIds: [mai.user.id],
    })
  ).body
})
afterEach(() => vi.unstubAllGlobals())

const callEveryone = async () => {
  await h.call(owner.token, 'POST', `/v1/conversations/${channel.id}/messages`, {
    text: '@Mai mật khẩu két là 1234',
  })
  await h.jobs.drain()
  await h.services.db.update(pushQueue).set({ sendAfter: new Date() })
  await h.jobs.push()
}
const sent = () =>
  calls.filter(({ url }) => url.endsWith('/send')).map(({ body }) => body as Sent[])
const phonesLeft = async () =>
  (await h.services.db.select().from(pushDevices)).map(({ token }) => token)

it('mặc định chỉ báo tên, quản trị bật thì mới kèm nội dung tin', async () => {
  await addPhone(mai, 'mai', 'android')
  await callEveryone()
  const url = `/c/${channel.id}`
  expect(sent()).toMatchObject([
    [
      {
        to: tokenOf('mai'),
        title: 'Anh Tùng · Kho',
        body: 'Tin nhắn mới',
        data: { url },
        tag: url,
        channelId: 'messages',
      },
    ],
  ])
  expect(JSON.stringify(calls)).not.toContain('1234')

  calls = []
  await h.call(owner.token, 'PATCH', '/v1/system', { pushText: true })
  await callEveryone()
  expect(sent()[0]?.[0]?.body).toContain('1234')
  await h.call(owner.token, 'PATCH', '/v1/system', { pushText: false })
})

it('nhãn gửi cho iPhone không dài quá mức Apple cho phép', async () => {
  await addPhone(mai, 'mai', 'ios')
  await callEveryone()
  const [message] = sent()[0] ?? []
  expect(message?.collapseId?.length).toBeLessThanOrEqual(64)
  expect(message).not.toHaveProperty('channelId')
})

it('một mã hỏng không làm máy khác mất thông báo, máy đã gỡ app thì xóa', async () => {
  await addPhone(mai, 'tot', 'android')
  await addPhone(mai, 'da-go', 'android')
  answer = (url, body) => {
    const batch = body as Sent[]
    if (batch.length > 1) return Response.json({ errors: [] }, { status: 400 })
    return batch[0]?.to === tokenOf('da-go') ? Response.json({ data: [gone] }) : ok(url, body)
  }
  await callEveryone()
  expect(sent()).toHaveLength(3)
  expect(await phonesLeft()).toEqual([tokenOf('tot')])
})

it('Expo quá tải thì thử lại', async () => {
  await addPhone(mai, 'mai', 'android')
  answer = (url, body) => (calls.length === 1 ? new Response(null, { status: 503 }) : ok(url, body))
  await callEveryone()
  expect(sent()).toHaveLength(2)
  expect(await h.services.db.$count(pushReceipts)).toBe(1)
})

it('biên nhận báo máy đã gỡ app thì ngừng gửi, và log không lộ mã nhận', async () => {
  await addPhone(mai, 'mai', 'android')
  await callEveryone()
  await h.jobs.push()
  expect(calls).toHaveLength(1)

  await h.services.db.update(pushReceipts).set({ checkAfter: new Date() })
  answer = () => Response.json({ data: { [`ve-${tokenOf('mai')}`]: gone } })
  await h.jobs.push()
  expect(calls[1]?.body).toEqual({ ids: [`ve-${tokenOf('mai')}`] })
  expect(await phonesLeft()).toEqual([])
  expect(h.lines.join('')).not.toContain(tokenOf('mai'))
})

it('app đăng ký bằng phiên đăng nhập, đăng xuất là ngừng nhận', async () => {
  const cookie = await h.signIn('member')
  const register = (token: string) =>
    h.app.inject({
      method: 'POST',
      url: '/v1/push/devices',
      headers: { cookie, origin: 'https://simple.test' },
      payload: { token, platform: 'android' },
    })
  expect((await register('khong-phai-ma')).statusCode).toBe(400)
  expect((await register(tokenOf('a'))).statusCode).toBe(200)
  // Expo đổi mã thì mã mới thay mã cũ của cùng máy.
  expect((await register(tokenOf('b'))).statusCode).toBe(200)
  expect(await phonesLeft()).toEqual([tokenOf('b')])

  const [device] = await h.services.db.select().from(pushDevices)
  await h.services.db.delete(sessions).where(eq(sessions.id, device?.sessionId ?? ''))
  expect(await phonesLeft()).toEqual([])
})
