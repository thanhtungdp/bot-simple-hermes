import type { Message, Run } from '@simple/contracts'
import { ACTIVE_RUN_STATUSES } from '@simple/contracts/limits'
import type { PendingMessage } from '../../store/chat-store'

export type TimelineItem =
  | { type: 'day'; key: string; at: string }
  | { type: 'message'; key: string; message: Message; run: Run | undefined; first: boolean }
  | { type: 'run'; key: string; run: Run }
  | { type: 'pending'; key: string; message: PendingMessage }

const GROUP_MS = 5 * 60_000
const isActive = ({ status }: Run) => (ACTIVE_RUN_STATUSES as readonly string[]).includes(status)
const dayOf = (iso: string) => new Date(iso).toDateString()

/**
 * Việc đang chạy nằm cuối cùng, gần ô nhập. Việc lỗi hoặc đã dừng nằm ngay dưới tin đã giao nó.
 * Việc xong thì đi kèm câu trả lời của bot.
 */
export function buildTimeline(
  messages: Message[],
  runs: Run[],
  pending: PendingMessage[],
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
    const newDay = !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt)
    if (newDay) items.push({ type: 'day', key: `day-${message.id}`, at: message.createdAt })
    const near =
      previous && Date.parse(message.createdAt) - Date.parse(previous.createdAt) < GROUP_MS
    const first = newDay || !near || previous?.sender.id !== message.sender.id
    const run = message.runId ? byId.get(message.runId) : undefined
    items.push({ type: 'message', key: message.clientId ?? message.id, message, run, first })
    const failed = ended.get(message.id)
    if (failed) items.push({ type: 'run', key: failed.id, run: failed })
    previous = message
  }
  for (const run of runs.filter(isActive)) items.push({ type: 'run', key: run.id, run })
  for (const message of pending) items.push({ type: 'pending', key: message.clientId, message })
  return items
}

export const activeRun = (runs: Run[] | undefined) => runs?.find(isActive)
