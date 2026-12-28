import type { Conversation, Message, Run } from '@simple/contracts'
import type { LiveText } from './chat-store'
import { taskIds } from './split'
import { withTopicMessage } from './topics'

/** Gộp theo số thứ tự: không trùng, luôn đúng trước sau dù tin tới lộn xộn. */
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const last = current.at(-1)?.seq ?? 0
  if (incoming.every((message, i) => message.seq === last + 1 + i)) return [...current, ...incoming]
  const bySeq = new Map(current.map((message) => [message.seq, message]))
  for (const message of incoming) bySeq.set(message.seq, message)
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq)
}

/** Tải lại mà không có gì mới thì giữ nguyên bản cũ, để màn hình không vẽ lại vô ích. */
export function withEntry<T>(record: Record<string, T>, id: string, value: T): Record<string, T> {
  const old = record[id]
  if (old !== undefined && JSON.stringify(old) === JSON.stringify(value)) return record
  return { ...record, [id]: value }
}

const activity = ({ lastMessage, createdAt }: Conversation) => lastMessage?.createdAt ?? createdAt

export function withLastMessage(
  list: Conversation[],
  message: Message,
  userId: string,
): Conversation[] {
  return list
    .map((item) =>
      item.id === message.conversationId && message.seq > item.lastSeq
        ? {
            ...item,
            lastSeq: message.seq,
            // Tin trong thread của Làm việc không phải tin cuối của Nhắn tin.
            lastMessage:
              message.topicId && taskIds(item).has(message.topicId) ? item.lastMessage : message,
            topics: withTopicMessage(item.topics, message, userId),
          }
        : item,
    )
    .sort((a, b) => activity(b).localeCompare(activity(a)))
}

export function mergeRun(runs: Run[], run: Run): Run[] {
  const index = runs.findIndex((item) => item.id === run.id)
  return index < 0 ? [...runs, run] : runs.with(index, run)
}

export function appendLive(
  current: LiveText | undefined,
  { offset, delta }: { offset: number; delta: string },
): LiveText {
  if (!current || offset < current.start) return { start: offset, text: delta }
  const position = offset - current.start
  // Hở một đoạn thì bắt đầu lại từ đây, thay vì ghép hai câu không liền nhau.
  if (position > current.text.length) return { start: offset, text: delta }
  return { start: current.start, text: current.text.slice(0, position) + delta }
}
