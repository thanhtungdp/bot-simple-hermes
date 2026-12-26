import type { Message, Run } from '@simple/contracts'
import { ACTIVE_RUN_STATUSES } from '@simple/contracts/limits'
import type { PendingMessage } from './chat-store'

export type TimelineItem =
  | { type: 'day'; key: string; at: string }
  | {
      type: 'message'
      key: string
      message: Message
      run: Run | undefined
      first: boolean
      /** Có khi tin này nằm ở luồng chính của kênh, chỗ mở được chủ đề. */
      thread?: ThreadSummary
    }
  /** Chủ đề có tin mới nhưng tin mở đầu đã trôi lên trên. */
  | { type: 'activity'; key: string; threadId: string; message: Message }
  | { type: 'run'; key: string; run: Run }
  | { type: 'pending'; key: string; message: PendingMessage; first: boolean }

export interface ThreadSummary {
  count: number
  last: Message | undefined
  /** Việc chưa xong hoặc bị lỗi trong chủ đề. */
  run: Run | undefined
}

const GROUP_MS = 5 * 60_000
const isActive = ({ status }: Run) => (ACTIVE_RUN_STATUSES as readonly string[]).includes(status)
/** Bot đã trả lời nhưng còn xin đọc thêm dữ liệu, thẻ duyệt vẫn phải hiện. */
export const isAsking = ({ status, approval }: Run) => status === 'completed' && approval !== null
const dayOf = (iso: string) => new Date(iso).toDateString()

/**
 * Việc đang chạy nằm cuối cùng, gần ô nhập. Việc lỗi hoặc đã dừng nằm ngay dưới tin đã giao nó.
 * Việc xong thì đi kèm câu trả lời của bot.
 */
export function buildTimeline(
  messages: Message[],
  runs: Run[],
  pending: PendingMessage[],
  /** Tin đã tự xóa vẫn giữ chỗ khi nó mở đầu một chủ đề còn trả lời. */
  keep: ReadonlySet<string> = new Set(),
  /** Người đang dùng máy, để tin chờ gửi xếp liền với tin trước của chính họ. */
  me?: string,
): TimelineItem[] {
  const items: TimelineItem[] = []
  const byId = new Map(runs.map((run) => [run.id, run]))
  const ended = new Map(
    runs
      .filter(({ status }) => status === 'failed' || status === 'stopped')
      .map((run) => [run.triggerMessageId, run]),
  )
  let previous: Message | undefined
  for (const message of messages) {
    if (message.erased && !keep.has(message.id)) continue
    const newDay = !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt)
    if (newDay)
      items.push({
        type: 'day',
        key: `day-${message.clientId ?? message.id}`,
        at: message.createdAt,
      })
    const near =
      previous && Date.parse(message.createdAt) - Date.parse(previous.createdAt) < GROUP_MS
    const first = newDay || !near || previous?.sender.id !== message.sender.id
    const run = message.runId ? byId.get(message.runId) : undefined
    items.push({ type: 'message', key: message.clientId ?? message.id, message, run, first })
    const failed = ended.get(message.id)
    if (failed) items.push({ type: 'run', key: failed.id, run: failed })
    previous = message
  }
  for (const run of runs.filter((item) => isActive(item) || isAsking(item)))
    items.push({ type: 'run', key: run.id, run })
  // Xếp y như khi đã gửi xong, để tin không nhích chỗ lúc máy chủ nhận.
  let at = previous?.createdAt
  let own = previous !== undefined && previous.sender.id === me
  for (const message of pending) {
    const { clientId, createdAt } = message
    const newDay = !at || dayOf(at) !== dayOf(createdAt)
    if (newDay) items.push({ type: 'day', key: `day-${clientId}`, at: createdAt })
    const near = at !== undefined && Date.parse(createdAt) - Date.parse(at) < GROUP_MS
    items.push({ type: 'pending', key: clientId, message, first: newDay || !near || !own })
    at = createdAt
    own = true
  }
  return items
}

/** Việc đang chạy. Có `topicId` thì chỉ tính topic đó, `null` là topic chung. */
export const activeRun = (runs: Run[] | undefined, topicId?: string | null) =>
  runs?.find((run) => isActive(run) && (topicId === undefined || run.topicId === topicId))

/** Phần thuộc về một chủ đề, hoặc tất cả khi là cuộc nhắn riêng. */
export const inThread = (messages: Message[], threadId: string) =>
  messages.filter((message) => message.id === threadId || message.threadId === threadId)

/**
 * Luồng chính của kênh nhóm. Tin trả lời được gom vào tin mở đầu. Nếu sau tin mở đầu đã có tin
 * khác thì thêm một dòng báo ở chỗ có trả lời mới nhất, để không ai bỏ lỡ.
 */
export function buildChannelTimeline(
  messages: Message[],
  runs: Run[],
  pending: PendingMessage[],
  /** Đang xem một đoạn cũ: phần trả lời mới hơn chưa tải, nên lấy số đếm của máy chủ. */
  partial = false,
  me?: string,
): TimelineItem[] {
  const threads = new Map<string, ThreadSummary>()
  const change = (id: string, next: (old: ThreadSummary) => Partial<ThreadSummary>) => {
    const old = threads.get(id) ?? { count: 0, last: undefined, run: undefined }
    threads.set(id, { ...old, ...next(old) })
  }
  for (const message of messages) {
    if (!message.threadId || message.erased) continue
    change(message.threadId, ({ count }) => ({ count: count + 1, last: message }))
  }
  for (const run of runs) {
    if (run.threadId && (isActive(run) || isAsking(run) || run.status === 'failed')) {
      change(run.threadId, () => ({ run }))
    }
  }

  const main = messages.filter((message) => !message.threadId)
  const lastMain = main.at(-1)
  const byAnchor = new Map<string, TimelineItem[]>()
  const orphans: TimelineItem[] = []
  for (const [threadId, { last }] of threads) {
    if (!last || lastMain?.id === threadId) continue
    const before = main.findLast((message) => message.seq < last.seq)
    if (before?.id === threadId) continue
    const item: TimelineItem = {
      type: 'activity',
      key: `activity-${last.id}`,
      threadId,
      message: last,
    }
    if (!before) orphans.push(item)
    else byAnchor.set(before.id, [...(byAnchor.get(before.id) ?? []), item])
  }

  const items: TimelineItem[] = [...orphans]
  // Trong topic, bot trả lời thẳng vào luồng chính nên việc của nó cũng nằm ở đây.
  const here = runs.filter(({ threadId }) => !threadId)
  for (const item of buildTimeline(main, here, pending, new Set(threads.keys()), me)) {
    if (item.type !== 'message') items.push(item)
    else {
      const thread = threads.get(item.message.id) ?? { count: 0, last: undefined, run: undefined }
      const { replies = 0 } = item.message
      if (partial && replies > thread.count) {
        items.push({ ...item, thread: { ...thread, count: replies, last: undefined } })
        items.push(...(byAnchor.get(item.message.id) ?? []))
        continue
      }
      items.push({ ...item, thread }, ...(byAnchor.get(item.message.id) ?? []))
    }
  }
  return items
}
