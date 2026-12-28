import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { createChatStore, type Place } from './chat-store'
import { ChatEngine } from './engine'
import { createServer, ME, PLACE, ROOM } from './fake-server'
import { openLocalDb } from './idb'
import type { LocalDb } from './local-db'
import { spanOf, within } from './span'

const TOPIC = '00000000-0000-7000-8000-000000000003'

let server: ReturnType<typeof createServer>
let db: LocalDb
let engine: ChatEngine

const seqs = (place: Place = PLACE) => {
  const state = engine.store.getState()
  return within(state.messages[ROOM] ?? [], spanOf(state, place)).map(({ seq }) => seq)
}
const upTo = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const start = async () => {
  engine = new ChatEngine(server.api, db, createChatStore(), ME, () => {})
  await engine.sync()
  await engine.open(ROOM)
}

beforeEach(async () => {
  server = createServer()
  db = await openLocalDb(crypto.randomUUID())
  for (let i = 1; i <= 5000; i++) server.post(`tin ${i}`)
})

it('nhảy tới tin rất cũ chỉ tải đoạn quanh nó, không tải phần nằm giữa', async () => {
  await start()
  const before = server.state.calls
  await engine.history.around(PLACE, 1000)
  expect(server.state.calls - before).toBe(2)
  expect(seqs()).toEqual(upTo(951, 1050))
})

it('tin cần tới ở gần thì nối thêm vào phần cuối', async () => {
  await start()
  await engine.history.around(PLACE, 4900)
  expect(seqs()).toEqual(upTo(4875, 5000))
})

it('đang xem đoạn cũ thì tin mới không chen vào, về cuối là thấy đủ', async () => {
  await start()
  await engine.history.around(PLACE, 1000)
  engine.receive({ type: 'message', message: server.post('vừa gửi') })
  expect(seqs()).toEqual(upTo(951, 1050))
  engine.history.latest(PLACE)
  expect(seqs()).toEqual(upTo(4951, 5001))
})

it('cuộn xuống mãi thì đoạn cũ nối liền với phần cuối', async () => {
  await start()
  await engine.history.around(PLACE, 4700)
  for (let i = 0; i < 5; i++) await engine.history.newer(PLACE)
  expect(seqs()).toEqual(upTo(4651, 5000))
  expect(engine.store.getState().windows).toEqual({})
})

it('cuộn dồn dập chỉ tải mỗi phía một trang', async () => {
  await start()
  await Promise.all([1, 2, 3].map(() => engine.history.older(PLACE)))
  expect(seqs()).toEqual(upTo(4901, 5000))
})

it('mất mạng lâu khi đang đọc đoạn cũ: đoạn đó còn nguyên, phần cuối là trang mới nhất', async () => {
  await start()
  await engine.history.around(PLACE, 1000)
  for (let i = 0; i < 1000; i++) server.post('lỡ')
  await engine.sync()
  expect(seqs()).toEqual(upTo(951, 1050))
  engine.history.latest(PLACE)
  expect(seqs()).toEqual(upTo(5951, 6000))
})

it('topic và luồng trả lời lâu không có tin vẫn hiện sau một lần tải', async () => {
  server.state.topicsEnabled = true
  const root = server.messages[9]
  const [reply, other] = [server.messages[19], server.messages[29]]
  if (!root || !reply || !other) throw new Error('thiếu tin')
  reply.threadId = root.id
  other.topicId = TOPIC
  await start()
  const thread = { ...PLACE, threadId: root.id }
  const topic = { ...PLACE, topicId: TOPIC }
  const before = server.state.calls
  await engine.history.older(thread)
  await engine.history.older(topic)
  expect(server.state.calls - before).toBe(2)
  expect(seqs(thread)).toEqual([10, 20, 30, ...upTo(4951, 5000)])
  expect(spanOf(engine.store.getState(), topic)).toMatchObject({ to: null, start: true })
  expect(seqs()).toEqual(upTo(4951, 5000))
})

it('chỉ giữ tin của vài cuộc trò chuyện mở gần nhất, mở lại vẫn thấy ngay khi mất mạng', async () => {
  await start()
  for (let i = 0; i < 8; i++) void engine.open(crypto.randomUUID())
  expect(seqs()).toEqual([])
  server.state.offline = true
  await engine.open(ROOM)
  expect(seqs()).toEqual(upTo(4951, 5000))
})

it('mở một thread cũ: hỏi trang cuối cùng lúc với đồng bộ, có tin mới vẫn liền mạch', async () => {
  server = createServer()
  server.state.topicsEnabled = true
  for (let i = 1; i <= 300; i++) server.post(`việc ${i}`).topicId = TOPIC
  for (let i = 301; i <= 900; i++) server.post(`tin ${i}`)
  const thread = { ...PLACE, topicId: TOPIC }
  engine = new ChatEngine(server.api, db, createChatStore(), ME, () => {})
  await engine.sync()
  await engine.openPlace(thread)
  await expect.poll(() => seqs(thread)[0]).toBe(251)
  const { messages } = engine.store.getState()
  expect(messages[ROOM]?.filter(({ topicId }) => topicId === TOPIC)).toHaveLength(50)

  // Mở lại lần nữa thì đã có sẵn, không hỏi lại trang đó.
  const before = server.state.calls
  await engine.history.prime(thread)
  expect(server.state.calls).toBe(before)
  await engine.history.older(thread)
  expect(seqs(thread)[0]).toBe(201)
})
