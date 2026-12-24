import type { Logger } from '../../../platform/logger'
import type { Services } from '../../../platform/services'
import { attemptDelivery } from './attempt'
import { claimDue, fanOut } from './queue'

export interface WebhookWorker {
  /** Xử lý hết việc đang có. Gọi khi vẫn đang chạy thì sẽ chạy thêm một vòng nữa. */
  drain: () => Promise<void>
}

export function createWebhookWorker(services: Services, log: Logger): WebhookWorker {
  let running: Promise<void> | undefined
  let again = false

  const pass = async () => {
    do {
      again = false
      while ((await fanOut(services.db)) > 0);
      for (;;) {
        const due = await claimDue(services.db)
        if (due.length === 0) break
        await Promise.all(due.map((item) => attemptDelivery(item, services, log)))
      }
    } while (again)
  }

  return {
    drain: () => {
      if (running) again = true
      else {
        running = pass().finally(() => {
          running = undefined
        })
      }
      return running
    },
  }
}
