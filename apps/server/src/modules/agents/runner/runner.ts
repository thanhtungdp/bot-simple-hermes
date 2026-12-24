import type { Logger } from '../../../platform/logger'
import { createLoop } from '../../../platform/loop'
import type { Services } from '../../../platform/services'
import { executeRun, type RunHandle } from './execute-run'
import { mergeIntoRunning } from './merge-runs'
import { claimRuns } from './queue'

export interface Runner {
  /** Nhận thêm lượt mới nếu còn chỗ. */
  tick: () => Promise<void>
  poke: (runId: string) => void
  close: () => Promise<void>
}

export function createRunner(services: Services, log: Logger): Runner {
  const active = new Map<string, RunHandle>()
  let closed = false

  const tick = createLoop(async () => {
    if (closed) return
    await mergeIntoRunning(services, log)
    for (const id of await claimRuns(services.db)) {
      if (active.has(id)) continue
      const handle = executeRun(services, id, log)
      active.set(id, handle)
      void handle.done.finally(() => {
        active.delete(id)
        // Xong một lượt thì có chỗ cho lượt đang chờ.
        tick().catch((error) => log.error({ err: error }, 'Chưa nhận được lượt mới'))
      })
    }
  })

  return {
    tick,
    poke: (runId) => active.get(runId)?.poke(),
    close: async () => {
      closed = true
      await Promise.all([...active.values()].map((handle) => handle.release()))
    },
  }
}
