import type { Message } from '@simple/contracts'
import { agentServers, agents, pushQueue } from '@simple/db'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

type User = Awaited<ReturnType<Harness['createUser']>>

let h: Harness
let owner: User
let mai: User
let agentId: string
let token: string
let room: string

const bot = (method: string, body: Record<string, unknown>, headers = {}, key = token) =>
  h.call(undefined, 'POST', `/bot${key}/${method}`, body, headers)
const messagesOf = async (user: User, id: string): Promise<Message[]> =>
  (await h.call(user.token, 'GET', `/v1/conversations/${id}/messages`)).body.items
const issue = () => h.call(owner.token, 'POST', `/v1/agents/${agentId}/token`)

beforeAll(async () => {
  h = await createHarness()
  owner = await h.createUser('owner')
  mai = await h.createUser('member')
  const { db } = h.services
  // Các file kiểm thử dùng chung một cơ sở dữ liệu.
  await db.delete(pushQueue)
  const [server] = await db
    .insert(agentServers)
    .values({ kind: 'hermes', name: 'Hermes', baseUrl: 'http://x.test', credential: 'x' })
    .returning()
  if (!server) throw new Error('Không tạo được máy chủ')
  const [agent] = await db
    .insert(agents)
    .values({ serverId: server.id, name: 'Bot Ngân hàng', color: '#FF9A4D', shape: 'round' })
    .returning()
  agentId = agent?.id ?? ''
  token = (await issue()).body.token.token
  const { body } = await h.call(owner.token, 'POST', '/v1/conversations', {
    title: 'Kế toán',
    memberIds: [mai.user.id],
    agentIds: [agentId],
  })
  room = body.id
})
afterAll(() => h.close())

it('nhắn vào nhóm, báo cho cả nhóm, gửi lại cùng mã thì không trùng', async () => {
  const body = { chat_id: room, text: '<b>+5.000.000đ</b>\nSố dư: 12.000.000đ', parse_mode: 'HTML' }
  const headers = { 'idempotency-key': 'gd-1' }
  const sent = await bot('sendMessage', body, headers)
  expect(sent.body).toMatchObject({
    ok: true,
    result: { message_id: 1, chat: { id: room, type: 'group' }, from: { is_bot: true } },
  })
  expect((await bot('sendMessage', body, headers)).body).toEqual(sent.body)
  expect(await messagesOf(mai, room)).toMatchObject([
    { text: '**+5.000.000đ**  \nSố dư: 12.000.000đ', sender: { kind: 'agent', id: agentId } },
  ])
  await h.jobs.drain()
  // Việc còn chờ của file kiểm thử khác cũng được chạy ở đây, nên chỉ xét đúng tin này.
  const [message] = await messagesOf(mai, room)
  const queued = await h.services.db.select().from(pushQueue)
  const told = queued.filter(({ refId }) => refId === message?.id).map(({ userId }) => userId)
  expect(new Set(told)).toEqual(new Set([owner.user.id, mai.user.id]))
})

it('trả lời vào chủ đề bằng message_id, kể cả khi đưa số của một tin trong chủ đề', async () => {
  const [root] = await messagesOf(mai, room)
  const first = await bot('sendMessage', { chat_id: room, text: 'Đã khớp', message_thread_id: 1 })
  expect(first.body.result.message_thread_id).toBe(1)
  const { message_id } = first.body.result
  await bot('sendMessage', { chat_id: room, text: 'Xong', reply_parameters: { message_id } })
  const replies = (await messagesOf(mai, room)).slice(1)
  expect(replies.map(({ threadId }) => threadId)).toEqual([root?.id, root?.id])
})

it('nhắn vào topic bằng số của topic, trả lời một tin trong đó thì trích dẫn nó', async () => {
  const { body: other } = await h.call(owner.token, 'POST', '/v1/conversations', {
    title: 'Thu chi',
    agentIds: [agentId],
  })
  const base = `/v1/conversations/${other.id}`
  await h.call(owner.token, 'POST', `${base}/topics-enabled`, { enabled: true })
  const { body: topic } = await h.call(owner.token, 'POST', `${base}/topics`, { title: 'Vào' })
  const target = { chat_id: other.id, message_thread_id: topic.number }
  const first = await bot('sendMessage', { ...target, text: '+5tr' })
  expect(first.body.result.message_thread_id).toBe(topic.number)
  const { message_id } = first.body.result
  await bot('sendMessage', { chat_id: other.id, text: 'Khớp', reply_parameters: { message_id } })
  expect(await messagesOf(owner, other.id)).toMatchObject([
    { topicId: topic.id, threadId: null, replyTo: null },
    { topicId: topic.id, threadId: null, replyTo: { seq: message_id } },
  ])
  await h.call(owner.token, 'PATCH', `/v1/topics/${topic.id}`, { closed: true })
  expect((await bot('sendMessage', { ...target, text: 'x' })).status).toBe(403)
})

it('nhắn riêng cho một người bằng mã hoặc email, bằng form thường hoặc đường dẫn', async () => {
  await bot('sendMessage', { chat_id: mai.user.id, text: 'Lương đã về' })
  const form = await h.app.inject({
    method: 'POST',
    url: `/bot${token}/sendMessage`,
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams({ chat_id: mai.user.email, text: 'Tin hai' }).toString(),
  })
  expect(form.json().result.chat).toMatchObject({ id: mai.user.id, type: 'private' })
  const query = new URLSearchParams({ chat_id: mai.user.id, text: 'Tin ba' })
  await h.call(undefined, 'GET', `/bot${token}/sendMessage?${query}`)
  const { body } = await h.call(mai.token, 'GET', '/v1/conversations')
  const direct = body.items.find((item: { agent: unknown }) => item.agent)
  expect((await messagesOf(mai, direct.id)).map(({ text }) => text)).toEqual([
    'Lương đã về',
    'Tin hai',
    'Tin ba',
  ])
})

it('gửi file kèm chú thích', async () => {
  const form = new FormData()
  form.append('document', new Blob(['a,b'], { type: 'text/csv' }), 'sao kê.csv')
  form.append('chat_id', room)
  form.append('caption', 'Sao kê hôm nay')
  const packed = new Response(form)
  const sent = await h.app.inject({
    method: 'POST',
    url: `/bot${token}/sendDocument`,
    headers: { 'content-type': packed.headers.get('content-type') ?? '' },
    payload: Buffer.from(await packed.arrayBuffer()),
  })
  expect(sent.json().ok).toBe(true)
  expect((await messagesOf(mai, room)).at(-1)).toMatchObject({
    text: 'Sao kê hôm nay',
    files: [{ name: 'sao kê.csv', mime: 'text/csv', size: 3 }],
  })
})

it('báo lỗi theo dạng của Telegram, không nhắn được vào kênh chưa thêm bot', async () => {
  const { body: other } = await h.call(owner.token, 'POST', '/v1/conversations', { title: 'Riêng' })
  expect((await bot('sendMessage', { chat_id: other.id, text: 'a' })).body).toMatchObject({
    ok: false,
    error_code: 403,
  })
  expect((await bot('sendMessage', { chat_id: 'la@x.vn', text: 'a' })).status).toBe(404)
  expect((await bot('sendMessage', { chat_id: room })).status).toBe(400)
  expect(
    (await bot('sendMessage', { chat_id: room, text: 'a', reply_parameters: '{' })).status,
  ).toBe(400)
  expect((await bot('deleteMessage', { chat_id: room })).status).toBe(404)
})

it('chỉ người quản lý bot xem được mã, đổi mã hoặc tắt bot thì mã cũ hết tác dụng', async () => {
  const path = `/v1/agents/${agentId}/token`
  expect((await h.call(mai.token, 'GET', path)).status).toBe(403)
  expect((await h.call(owner.token, 'GET', path)).body.token.token).toBe(token)
  const old = token
  token = (await issue()).body.token.token
  expect((await bot('getMe', {}, {}, old)).status).toBe(401)
  expect((await bot('getMe', {})).body.result.first_name).toBe('Bot Ngân hàng')
  await h.call(owner.token, 'PATCH', `/v1/agents/${agentId}`, { enabled: false })
  expect((await bot('getMe', {})).status).toBe(401)
  await h.call(owner.token, 'PATCH', `/v1/agents/${agentId}`, { enabled: true })
  await h.call(owner.token, 'DELETE', path)
  expect((await bot('getMe', {})).status).toBe(401)
  const logs = h.lines.join('')
  for (const secret of [old, token]) expect(logs).not.toContain(secret.split(':')[1])
  expect(logs).not.toContain('Lương đã về')
})
