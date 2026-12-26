import type { Message, Run } from '@simple/contracts'
import type { PendingMessage, Place } from './chat-store'
import { type Span, within } from './span'
import {
  activeRun,
  buildChannelTimeline,
  buildTimeline,
  inThread,
  type TimelineItem,
} from './timeline'

/** Đúng phần thuộc về nơi đang xem: luồng chính, một topic, hoặc một luồng trả lời. */
export function itemsAt(input: {
  all: Message[]
  span: Span | undefined
  allRuns: Run[]
  allPending: PendingMessage[]
  place: Place
  topicsEnabled: boolean
  me?: string
}): TimelineItem[] {
  const { all, span, allRuns, allPending, topicsEnabled, me } = input
  const { conversationId: id, threadId, topicId } = input.place
  const messages = within(all, span)
  // Việc đang chạy và tin chờ gửi thuộc về cuối cuộc trò chuyện, không phải đoạn cũ đang xem.
  const partial = Boolean(span?.to)
  const runs = partial ? allRuns.filter((run) => activeRun([run]) === undefined) : allRuns
  const inTopic = (item: { topicId?: string | null }) =>
    !topicsEnabled || (item.topicId ?? null) === topicId
  const pending = allPending.filter(
    (item) =>
      !partial &&
      item.conversationId === id &&
      (item.threadId ?? null) === threadId &&
      (threadId !== null || inTopic(item)),
  )
  if (threadId) {
    return buildTimeline(
      inThread(messages, threadId),
      runs.filter((run) => run.threadId === threadId),
      pending,
      new Set([threadId]),
      me,
    )
  }
  return buildChannelTimeline(messages.filter(inTopic), runs.filter(inTopic), pending, partial, me)
}
