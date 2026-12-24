import type { Logger } from '../../../platform/logger'
import { createLoop } from '../../../platform/loop'
import type { Services } from '../../../platform/services'
import { attemptDelivery } from './attempt'
import { claimDue } from './queue'

/** Gửi hết các lượt đã đến giờ. */
export const createWebhookSender = (services: Services, log: Logger) =>
  createLoop(async () => {
    for (;;) {
      const due = await claimDue(services.db)
      if (due.length === 0) return
      await Promise.all(due.map((item) => attemptDelivery(item, services, log)))
    }
  })
