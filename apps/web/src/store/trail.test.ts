import { expect, test } from 'vitest'
import { Trail } from './trail'

function memory(): Storage {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  } as unknown as Storage
}

const place = { conversationId: 'room', threadId: 'thread', topicId: 'topic' }
const spot = { seq: 42, shift: 13, atEnd: false, seen: 60 }

test('mở lại thì về đúng topic, luồng và chỗ đang đọc, kể cả sau khi tải lại trang', () => {
  const storage = memory()
  const before = new Trail('me', storage)
  before.visit(place)
  before.keepSpot('topic', spot)
  before.close()

  const after = new Trail('me', storage)
  expect(after.last).toBe('room')
  expect(after.placeOf('room')).toEqual(place)
  expect(after.spotOf('topic')).toEqual(spot)
  // Người khác đăng nhập trên cùng máy thì bắt đầu từ đầu.
  const other = new Trail('other', storage)
  expect(other.last).toBeNull()
  other.visit(place)
  expect(new Trail('third', storage).placeOf('room').threadId).toBeNull()
})

test('cuộc trò chuyện chưa mở hoặc đã rời thì vào thẳng luồng chính', () => {
  const trail = new Trail('me', memory())
  trail.visit(place)
  trail.forget('room')
  expect(trail.last).toBeNull()
  expect(trail.placeOf('room')).toEqual({ conversationId: 'room', threadId: null, topicId: null })
})

test('dữ liệu lưu bị hỏng thì bỏ qua', () => {
  const storage = memory()
  storage.setItem('simple.trail.me', '{hỏng')
  expect(new Trail('me', storage).last).toBeNull()
})
