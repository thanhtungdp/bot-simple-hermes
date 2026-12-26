import { boardItems, members, messages, outbox, pushQueue } from '@simple/db'
import { and, eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let an: Awaited<ReturnType<Harness['createUser']>>
let binh: typeof an
let room: string
beforeAll(async () => {
  h = await createHarness()
  an = await h.createUser('member', ['chat.read', 'chat.write', 'channels.create'])
  binh = await h.createUser('member', ['chat.read', 'chat.write', 'channels.create'])
  const body = { title: 'Kho', memberIds: [binh.user.id] }
  room = (await h.call(an.token, 'POST', '/v1/conversations', body)).body.id
})
afterAll(() => h.close())

const send = async (text: string) =>
  (await h.call(an.token, 'POST', `/v1/conversations/${room}/messages`, { text })).body
const add = (body: object) =>
  h.call(an.token, 'POST', `/v1/conversations/${room}/board`, body as Record<string, unknown>)
const board = async () =>
  (await h.call(binh.token, 'GET', `/v1/conversations/${room}/board`)).body.items

it('ghim tin, ai trong nhóm cũng bỏ ghim được, người ngoài thì không thấy gì', async () => {
  const message = await send('Giá thép hôm nay')
  const { body } = await add({ kind: 'pin', messageId: message.id })
  expect((await add({ kind: 'pin', messageId: message.id })).status).toBe(409)
  expect(await board()).toMatchObject([
    { kind: 'pin', text: 'Giá thép hôm nay', message: { seq: message.seq } },
  ])
  const stranger = await h.createUser('member', ['chat.read', 'chat.write', 'channels.create'])
  expect((await h.call(stranger.token, 'DELETE', `/v1/board/${body.id}`)).status).toBe(404)
  expect((await h.call(binh.token, 'DELETE', `/v1/board/${body.id}`)).status).toBe(200)
  expect(await board()).toEqual([])
})

it('ghim nhiều tin, sắp xếp lại được, tin mới ghim nằm trên cùng', async () => {
  const pin = async (text: string) => {
    const { id } = await send(text)
    return (await add({ kind: 'pin', messageId: id })).body.id as string
  }
  const order = async () => (await board()).map((item: { text: string }) => item.text)
  const sort = (token: string, ids: string[]) =>
    h.call(token, 'POST', `/v1/conversations/${room}/board/order`, { ids })
  const [one, two, three] = [await pin('một'), await pin('hai'), await pin('ba')]
  const note = (await add({ kind: 'note', text: 'Mã két' })).body.id
  expect(await order()).toEqual(['ba', 'hai', 'một', 'Mã két'])
  expect((await sort(binh.token, [one, three, two])).status).toBe(200)
  expect(await order()).toEqual(['một', 'ba', 'hai', 'Mã két'])
  const four = await pin('bốn')
  expect(await order()).toEqual(['bốn', 'một', 'ba', 'hai', 'Mã két'])
  const stranger = await h.createUser('member', ['chat.read', 'chat.write', 'channels.create'])
  expect((await sort(stranger.token, [two])).status).toBe(404)
  for (const id of [one, two, three, four]) await h.call(an.token, 'DELETE', `/v1/board/${id}`)
  await h.call(an.token, 'DELETE', `/v1/board/${note}`)
})

it('mỗi người một phiếu, đổi được và rút được', async () => {
  const { body } = await add({ kind: 'poll', text: 'Ăn gì?', options: ['Phở', 'Bún'] })
  const vote = (token: string, option: number | null) =>
    h.call(token, 'POST', `/v1/board/${body.id}/vote`, { option })
  await vote(an.token, 0)
  await vote(binh.token, 0)
  await vote(binh.token, 1)
  expect((await vote(binh.token, 9)).status).toBe(400)
  const counts = async () =>
    (await board())[0].options.map((item: { voters: unknown[] }) => item.voters.length)
  expect(await counts()).toEqual([1, 1])
  await vote(an.token, null)
  expect(await counts()).toEqual([0, 1])
  expect((await h.call(binh.token, 'DELETE', `/v1/board/${body.id}`)).status).toBe(403)
  await h.call(an.token, 'DELETE', `/v1/board/${body.id}`)
})

it('tới giờ thì nhắc đúng một lần, người đã tắt thông báo không bị báo', async () => {
  const past = { kind: 'reminder', text: 'Gọi khách', dueAt: new Date(0).toISOString() }
  expect((await add(past)).status).toBe(400)
  const { body } = await add({ ...past, dueAt: new Date(Date.now() + 60_000).toISOString() })
  await h.call(binh.token, 'POST', `/v1/conversations/${room}/preferences`, { muted: true })
  await h.services.db
    .update(boardItems)
    .set({ dueAt: new Date(0) })
    .where(eq(boardItems.id, body.id))
  await h.jobs.onTheClock()
  await h.jobs.onTheClock()
  const { items } = (await h.call(an.token, 'GET', `/v1/conversations/${room}/messages`)).body
  const reminders = items.filter((item: { text: string }) => item.text.includes('Gọi khách'))
  expect(reminders).toMatchObject([{ sender: { kind: 'system' } }])
  await h.jobs.drain()
  const told = await h.services.db
    .select({ userId: pushQueue.userId })
    .from(pushQueue)
    .where(eq(pushQueue.refId, reminders[0].id))
  expect(told).toEqual([{ userId: an.user.id }])
})

it('kho ảnh, file và link của nhóm', async () => {
  await send('Xem https://a.vn/x?y=1, rồi https://b.vn/z.')
  const { items } = (await h.call(binh.token, 'GET', `/v1/conversations/${room}/links`)).body
  expect(items.map((item: { url: string }) => item.url)).toEqual([
    'https://a.vn/x?y=1',
    'https://b.vn/z',
  ])
  const upload = await h.app.inject({
    method: 'POST',
    url: `/v1/conversations/${room}/files?name=bao-gia.pdf`,
    headers: { authorization: `Bearer ${an.token}`, 'content-type': 'application/pdf' },
    payload: Buffer.from('%PDF-1.4'),
  })
  const fileIds = [upload.json().id]
  await h.call(an.token, 'POST', `/v1/conversations/${room}/messages`, { fileIds })
  const files = async (kind: string) =>
    (await h.call(binh.token, 'GET', `/v1/conversations/${room}/files?kind=${kind}`)).body.items
  expect(await files('file')).toMatchObject([{ file: { name: 'bao-gia.pdf' } }])
  expect(await files('image')).toEqual([])
})

it('tin hết hạn thì mất chữ, file và mọi bản sao, nhưng giữ số thứ tự', async () => {
  const { db, storage } = h.services
  const ttl = (token: string, ttlHours: number | null) =>
    h.call(token, 'POST', `/v1/conversations/${room}/ttl`, { ttlHours })
  expect((await ttl(binh.token, 24)).status).toBe(403)
  expect((await ttl(an.token, 24)).body.ttlHours).toBe(24)
  const secret = await send('mật khẩu két là 1234')
  expect(Date.parse(secret.expiresAt)).toBeGreaterThan(Date.now() + 23 * 3_600_000)
  await add({ kind: 'pin', messageId: secret.id })
  const upload = await h.app.inject({
    method: 'POST',
    url: `/v1/conversations/${room}/files?name=mat.txt`,
    headers: { authorization: `Bearer ${an.token}`, 'content-type': 'text/plain' },
    payload: 'mật',
  })
  const fileId = upload.json().id
  const body = { text: 'kèm file', fileIds: [fileId] }
  const second = (await h.call(an.token, 'POST', `/v1/conversations/${room}/messages`, body)).body
  await h.jobs.drain()

  await db
    .update(messages)
    .set({ expiresAt: new Date(0) })
    .where(eq(messages.conversationId, room))
  const last = async () =>
    (await h.call(an.token, 'GET', `/v1/conversations/${room}/messages?limit=2`)).body.items
  const gone = [
    { seq: secret.seq, text: '', erased: true },
    { seq: second.seq, text: '', files: [], erased: true },
  ]
  // Ẩn ngay cả khi Worker chưa chạy.
  expect(await last()).toMatchObject(gone)
  expect(await board()).not.toContainEqual(expect.objectContaining({ kind: 'pin' }))
  await h.jobs.onTheClock()
  expect(await last()).toMatchObject(gone)
  expect(await storage.get(`files/${fileId}`)).toBeUndefined()
  const copies = await db
    .select()
    .from(outbox)
    .where(and(eq(outbox.type, 'message.created'), sql`${outbox.payload}->>'id' = ${secret.id}`))
  expect(copies).toEqual([])
  await ttl(an.token, null)
})

it('ghim cuộc trò chuyện là việc riêng của từng người', async () => {
  const path = `/v1/conversations/${room}/preferences`
  expect((await h.call(an.token, 'POST', path, { pinned: true })).body.pinned).toBe(true)
  const rows = await h.services.db.select().from(members).where(eq(members.conversationId, room))
  expect(rows.filter((row) => row.pinned)).toHaveLength(1)
})
