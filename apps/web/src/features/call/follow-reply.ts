import type { Run } from '@simple/contracts'
import type { ChatStore } from '../../store/chat-store'
import { cutSentences } from './sentences'

/** Chờ tin cuối của bot tới sau khi lượt chạy báo xong. */
const LAST_WAIT_MS = 2_000

export interface ReplyEvents {
  onSentence: (text: string) => void
  onRun: (run: Run) => void
  /** Bot đã trả lời xong, hoặc dừng giữa chừng. */
  onEnd: (run: Run) => void
}

const ACTIVE = new Set<Run['status']>(['queued', 'running', 'waiting'])

/** Chữ còn phải đọc khi đã có tin cuối. Tin cuối thường bỏ các câu bot nói trong lúc đang làm. */
export function finalText(live: string, spoken: number, final: string) {
  if (final.startsWith(live.slice(0, spoken))) return { text: final, from: spoken }
  const start = live.lastIndexOf(final.trim())
  if (start >= 0) return { text: live, from: Math.max(start, spoken) }
  return { text: final, from: 0 }
}

/** Theo dõi câu trả lời cho một tin và đưa ra từng câu ngay khi bot viết xong câu đó. */
export function followReply(
  store: ChatStore,
  { id, conversationId }: { id: string; conversationId: string },
  events: ReplyEvents,
) {
  let live = ''
  let spoken = 0
  let seen: Run | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    unsubscribe()
    clearTimeout(timer)
  }
  const read = (text: string, from: number, done: boolean) => {
    const { sentences, next } = cutSentences(text, from, done)
    spoken = next
    for (const sentence of sentences) events.onSentence(sentence)
  }
  const finish = (run: Run, final?: string) => {
    stop()
    if (final !== undefined) {
      const rest = finalText(live, spoken, final)
      read(rest.text, rest.from, true)
    } else if (run.status === 'completed') read(live, spoken, true)
    events.onEnd(run)
  }
  const check = () => {
    const state = store.getState()
    const runs = state.runs[conversationId] ?? []
    const mine = runs.find((run) => run.triggerMessageId === id)
    const run = runs.find((item) => item.id === mine?.mergedInto) ?? mine
    if (!run) return
    if (run !== seen) {
      seen = run
      events.onRun(run)
    }
    const text = state.live[run.id]
    if (text?.start === 0 && text.text.length > live.length) {
      live = text.text
      read(live, spoken, false)
    }
    const answer = state.messages[conversationId]?.findLast((message) => message.runId === run.id)
    if (answer) return finish(run, answer.text)
    if (ACTIVE.has(run.status)) return
    if (run.status !== 'completed') return finish(run)
    timer ??= setTimeout(() => finish(run), LAST_WAIT_MS)
  }
  const unsubscribe = store.subscribe(check)
  check()
  return stop
}
