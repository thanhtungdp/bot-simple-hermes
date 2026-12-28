import type { Conversation, Message, Run, Topic } from '@simple/contracts'
import { expect, it } from 'vitest'
import { withLastMessage } from './merge'
import { chatPlace, chatRuns, chatTopics, chatUnread } from './split'
import { botThreads } from './work'

const topic = (id: string, task?: boolean): Topic =>
  ({ id, task, title: id, general: id === 'chung', muted: false, unread: 2, lastSeq: 1 }) as Topic
const room = (...topics: Topic[]) =>
  ({
    id: 'room',
    topicsEnabled: true,
    topics,
    lastSeq: 1,
    lastMessage: null,
    createdAt: '',
  }) as unknown as Conversation
const ids = (topics: Topic[]) => topics.map(({ id }) => id)

it('Nhắn tin chỉ thấy topic, Làm việc chỉ thấy thread', () => {
  const both = room(topic('chung', false), topic('khach', false), topic('viec', true))
  expect(ids(chatTopics(both))).toEqual(['chung', 'khach'])
  expect(botThreads(both).map(({ key }) => key)).toEqual(['viec'])
  expect(chatUnread(both)).toBe(4)
  const runs = [{ topicId: 'viec' }, { topicId: null }, { topicId: 'khach' }] as Run[]
  expect(chatRuns(both, runs)).toEqual(runs.slice(1))
})

it('chỉ có thread thì Nhắn tin là một khung liền, bật topic mà chưa có gì thì vẫn có thanh', () => {
  expect(chatTopics(room(topic('chung', false), topic('viec', true)))).toEqual([])
  expect(ids(chatTopics(room(topic('chung', false))))).toEqual(['chung'])
})

it('máy chủ cũ chưa phân biệt thì topic hiện ở cả hai bên', () => {
  const old = room(topic('chung'), topic('a'))
  expect(ids(chatTopics(old))).toEqual(['chung', 'a'])
  expect(botThreads(old)).toHaveLength(2)
})

it('lần trước xem thread thì Nhắn tin mở lại ở phần chung', () => {
  const both = room(topic('chung', false), topic('khach', false), topic('viec', true))
  const at = (topicId: string) => ({ conversationId: 'room', threadId: 'x', topicId })
  expect(chatPlace(both, at('viec'))).toMatchObject({ topicId: null, threadId: null })
  expect(chatPlace(both, at('khach'))).toEqual(at('khach'))
})

it('tin mới trong thread không thành tin cuối của Nhắn tin', () => {
  const list = [room(topic('chung', false), topic('viec', true))]
  const say = (seq: number, topicId: string | null) =>
    ({ conversationId: 'room', seq, topicId, sender: { id: 'bot' }, createdAt: '1' }) as Message
  const [after] = withLastMessage(list, say(2, 'viec'), 'me')
  expect(after).toMatchObject({ lastSeq: 2, lastMessage: null })
  expect(withLastMessage(list, say(2, null), 'me')[0]?.lastMessage?.seq).toBe(2)
})
