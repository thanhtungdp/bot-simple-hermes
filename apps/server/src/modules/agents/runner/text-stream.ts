import type { Db } from '@simple/db'
import { MAX_DELTA, notifyLive } from '../../../platform/live'

const FLUSH_MS = 50

/** Gộp chữ theo nhịp 50 ms trước khi đẩy lên màn hình, thay vì đẩy từng chữ. */
export function createTextStream(
  db: Db,
  run: { id: string; conversationId: string },
  onError: (error: unknown) => void,
) {
  let pending = ''
  let sent = 0
  let timer: NodeJS.Timeout | undefined
  let tail = Promise.resolve()

  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    while (pending) {
      const delta = pending.slice(0, MAX_DELTA)
      pending = pending.slice(MAX_DELTA)
      const notice = {
        type: 'text' as const,
        conversationId: run.conversationId,
        runId: run.id,
        offset: sent,
        delta,
      }
      sent += delta.length
      tail = tail.then(async () => void (await notifyLive(db, notice))).catch(onError)
    }
    return tail
  }

  return {
    push: (delta: string) => {
      pending += delta
      timer ??= setTimeout(flush, FLUSH_MS)
    },
    flush,
  }
}
