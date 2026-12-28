import type { Conversation, Message, Topic } from '@simple/contracts'
import { describe, expect, it } from 'vitest'
import { losingTopics, topicAt, topicKey, unreadOf, withTopicMessage } from './topics'

const ME = 'me'
const topic = (id: string, change: Partial<Topic> = {}): Topic => ({
  id,
  number: 1,
  title: id,
  icon: '💬',
  general: id === 'chung',
  task: false,
  pinned: false,
  closed: false,
  createdBy: null,
  lastSeq: 1,
  unread: 0,
  muted: false,
  ...change,
})
const room = (topics: Topic[], change: Partial<Conversation> = {}) =>
  ({
    id: 'room',
    topicsEnabled: topics.length > 0,
    topics,
    lastSeq: 9,
    lastReadSeq: 4,
    ...change,
  }) as Conversation
const message = (seq: number, topicId: string | null, senderId = 'mai') =>
  ({ seq, topicId, sender: { kind: 'user', id: senderId, name: '' } }) as Message

describe('topic trên máy', () => {
  it('tin mới đẩy topic lên trên và chỉ tính chưa đọc với tin của người khác', () => {
    const topics = [topic('chung'), topic('ghim', { pinned: true }), topic('a'), topic('b')]
    const next = withTopicMessage(topics, message(5, 'b'), ME)
    expect(next.map(({ id, unread }) => [id, unread])).toEqual([
      ['chung', 0],
      ['ghim', 0],
      ['b', 1],
      ['a', 0],
    ])
    // Nhận lại đúng tin đó sau khi đồng bộ thì không đếm thêm.
    expect(withTopicMessage(next, message(5, 'b'), ME)).toEqual(next)
    expect(withTopicMessage(next, message(6, null, ME), ME)[0]).toMatchObject({
      lastSeq: 6,
      unread: 0,
    })
  })

  it('số chưa đọc của kênh bỏ qua topic đã tắt báo', () => {
    const topics = [topic('chung', { unread: 2 }), topic('a', { unread: 3, muted: true })]
    expect(unreadOf(room(topics))).toBe(2)
    expect(unreadOf(room([]))).toBe(5)
  })

  it('topic không còn thì về topic chung, và tin của nó phải tải lại', () => {
    const before = room([topic('chung'), topic('a')])
    const after = room([topic('chung')])
    expect(topicKey(topicAt(before, 'a'))).toBe('a')
    expect(topicKey(topicAt(after, 'a'))).toBeNull()
    expect(topicAt(room([]), 'a')).toBeUndefined()
    expect(losingTopics([before], [after])).toEqual(['room'])
    expect(losingTopics([after], [before])).toEqual([])
  })
})
