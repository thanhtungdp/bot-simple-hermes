import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { createChatStore } from './chat-store'
import { ChatEngine } from './engine'
import { createServer, ME, ROOM } from './fake-server'
import { openLocalDb } from './idb'
import { findRoom } from './rooms'

const COMMENTS = '00000000-0000-7000-8000-0000000000c1'

it('bình luận của một dòng không làm đổi danh sách chat, chỗ đang mở vẫn nhận tin', async () => {
  const server = createServer()
  const message = server.post('chào')
  const db = await openLocalDb(crypto.randomUUID())
  const engine = new ChatEngine(server.api, db, createChatStore(), ME, () => {})
  await engine.sync()
  const { conversations } = engine.store.getState()
  const calls = server.state.calls
  const comment = { ...message, id: 'c1', conversationId: COMMENTS, seq: 1 }

  // Chưa mở phần bình luận: không nhớ gì, cũng không tải lại danh sách.
  engine.receive({ type: 'message', message: comment, aside: true })
  expect(engine.store.getState().conversations).toBe(conversations)
  expect(server.state.calls).toBe(calls)

  const [room] = conversations
  if (!room) throw new Error('Thiếu cuộc trò chuyện mẫu')
  const record = { tableId: 't1', id: 'r1' }
  engine.store.setState({
    rooms: { [COMMENTS]: { ...room, id: COMMENTS, lastSeq: 0, record } },
    messages: { [COMMENTS]: [] },
  })
  engine.receive({ type: 'message', message: comment, aside: true })
  const state = engine.store.getState()
  expect(state.messages[COMMENTS]).toEqual([comment])
  expect(findRoom(state, COMMENTS)?.lastSeq).toBe(1)
  expect(state.conversations.map(({ id }) => id)).toEqual([ROOM])

  // Rời đi thì tin vẫn còn trong bộ nhớ, tới khi đã mở nhiều nơi khác.
  engine.leave(COMMENTS)
  expect(engine.store.getState().messages[COMMENTS]).toEqual([comment])
  for (let i = 0; i < 8; i++) engine.leave(`khác ${i}`)
  expect(engine.store.getState().messages[COMMENTS]).toBeUndefined()
})
