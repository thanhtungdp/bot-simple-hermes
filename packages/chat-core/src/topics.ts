import type { Conversation, Message, Topic } from '@simple/contracts'

/** Topic chung, rồi topic ghim, rồi topic mới có tin. Cùng thứ tự với máy chủ. */
const inOrder = (a: Topic, b: Topic) =>
  Number(b.general) - Number(a.general) ||
  Number(b.pinned) - Number(a.pinned) ||
  b.lastSeq - a.lastSeq

/** Topic đang xem. Mã rỗng hoặc topic đã bị xóa thì về topic chung. */
export const topicAt = ({ topicsEnabled, topics }: Conversation, id: string | null | undefined) =>
  topicsEnabled
    ? (topics.find((topic) => topic.id === id) ?? topics.find(({ general }) => general))
    : undefined

/** Mã mà tin trong topic này mang theo. */
export const topicKey = (topic: Topic | undefined) => (!topic || topic.general ? null : topic.id)

export const unreadOf = ({ topicsEnabled, topics, lastSeq, lastReadSeq }: Conversation) =>
  topicsEnabled
    ? topics.reduce((sum, { unread, muted }) => sum + (muted ? 0 : unread), 0)
    : Math.max(0, lastSeq - lastReadSeq)

/** Tin mới tới thì topic của nó lên trên và có thêm một tin chưa đọc. */
export function withTopicMessage(topics: Topic[], message: Message, userId: string): Topic[] {
  const current = message.topicId ?? null
  const waiting = message.sender.id === userId ? 0 : 1
  return topics
    .map((topic) =>
      (topic.general ? null : topic.id) === current && message.seq > topic.lastSeq
        ? { ...topic, lastSeq: message.seq, unread: topic.unread + waiting }
        : topic,
    )
    .sort(inOrder)
}

/** Những cuộc trò chuyện vừa mất một topic: tin của topic đó phải biến khỏi máy. */
export function losingTopics(before: Conversation[], after: Conversation[]): string[] {
  const kept = new Set(after.flatMap(({ topics }) => topics.map(({ id }) => id)))
  return before
    .filter(({ topics }) => (topics ?? []).some(({ id }) => !kept.has(id)))
    .map(({ id }) => id)
}
