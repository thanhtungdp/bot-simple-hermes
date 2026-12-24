import { createRunner, queueRuns } from './modules/agents'
import { createWebhookSender, queueWebhooks } from './modules/webhooks'
import { dispatchEvents } from './platform/dispatcher'
import type { LiveNotice } from './platform/live'
import type { Logger } from './platform/logger'
import { createLoop } from './platform/loop'
import type { Services } from './platform/services'

export interface Jobs {
  /** Chia sự kiện mới rồi xử lý mọi việc đang chờ. Không đợi lượt chạy của bot xong. */
  drain: () => Promise<void>
  onLive: (payload: string) => void
  close: () => Promise<void>
}

/** Toàn bộ việc nền của Worker, tách khỏi phần khởi động để kiểm thử được. */
export function createJobs(services: Services, log: Logger): Jobs {
  const runner = createRunner(services, log)
  const sendWebhooks = createWebhookSender(services, log)
  const drain = createLoop(async () => {
    while ((await dispatchEvents(services.db, [queueWebhooks, queueRuns])) > 0);
    await Promise.all([sendWebhooks(), runner.tick()])
  })

  return {
    drain,
    onLive: (payload) => {
      const notice = JSON.parse(payload) as LiveNotice
      if (notice.type !== 'control') return
      runner.poke(notice.runId)
      drain().catch((error) => log.error({ err: error }, 'Worker lỗi, sẽ thử lại'))
    },
    close: async () => {
      await runner.close()
      await drain()
    },
  }
}
