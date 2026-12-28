import type { Conversation, Run, Topic } from '@simple/contracts'
import type { Place } from './chat-store'

/**
 * Nhắn tin và Làm việc chia nhau các topic của một bot: thread là việc giao cho bot, topic là chủ đề
 * nói chuyện lâu dài. Máy chủ trước bản 0.54 chưa phân biệt được, nên lúc đó topic hiện ở cả hai bên.
 */
export const inWork = ({ task }: Pick<Topic, 'task'>) => task !== false
export const inChat = ({ task }: Pick<Topic, 'task'>) => task !== true
/** Topic này thuộc chế độ nào khi xem riêng với bot. Trống khi máy chủ cũ chưa phân biệt được. */
export const sideOf = ({ agent }: Pick<Conversation, 'agent'>, topic: Topic | undefined) =>
  !agent || topic?.task === undefined ? undefined : topic.task ? 'work' : 'chat'
/** Máy chủ có biết phân biệt thread với topic không. */
export const knowsTasks = ({ topics }: Pick<Conversation, 'topics'>) =>
  topics.some(({ task }) => task !== undefined)

export const taskIds = ({ topics }: Pick<Conversation, 'topics'>) =>
  new Set(topics.flatMap((topic) => (inChat(topic) ? [] : topic.id)))

/** Các topic hiện trên thanh topic của Nhắn tin. Chỉ có mỗi topic chung thì khỏi cần thanh. */
export function chatTopics({ topics, topicsEnabled }: Conversation): Topic[] {
  if (!topicsEnabled) return []
  const own = topics.filter(inChat)
  return own.length > 1 || own.length === topics.length ? own : []
}

/** Số tin chưa đọc của riêng phần Nhắn tin. */
export const chatUnread = ({ topicsEnabled, topics, lastSeq, lastReadSeq }: Conversation) =>
  topicsEnabled
    ? topics.reduce((sum, topic) => sum + (topic.muted || !inChat(topic) ? 0 : topic.unread), 0)
    : Math.max(0, lastSeq - lastReadSeq)

/** Lượt chạy của bot trong phần Nhắn tin. */
export function chatRuns(conversation: Conversation | undefined, runs: Run[] = []): Run[] {
  const tasks = conversation && taskIds(conversation)
  return tasks?.size ? runs.filter(({ topicId }) => !topicId || !tasks.has(topicId)) : runs
}

/** Chỗ mở ra từ danh sách Nhắn tin. Lần trước đang xem một thread thì về phần chung. */
export function chatPlace(conversation: Conversation | undefined, place: Place): Place {
  const task = conversation?.topics.some((topic) => topic.id === place.topicId && !inChat(topic))
  return task ? { ...place, topicId: null, threadId: null } : place
}
