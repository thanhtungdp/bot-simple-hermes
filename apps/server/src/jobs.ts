import { createRunner, queueRuns } from './modules/agents'
import {
  createAutomationRunner,
  queueAutomations,
  queueDatedAutomations,
} from './modules/automations'
import { sendReminders } from './modules/board'
import { eraseExpired } from './modules/chat'
import { removeOrphanComments } from './modules/comments'
import { createPushSender, queueNotifications } from './modules/notifications'
import { createPurger, createSweeper, createTuner } from './modules/tables'
import { createWebhookSender, queueWebhooks } from './modules/webhooks'
import { dispatchEvents } from './platform/dispatcher'
import type { LiveNotice } from './platform/live'
import type { Logger } from './platform/logger'
import { createLoop } from './platform/loop'
import type { Services } from './platform/services'

export interface Jobs {
  /** Chia sự kiện mới rồi xử lý mọi việc đang chờ. Không đợi lượt chạy của bot xong. */
  drain: () => Promise<void>
  /** Gửi các thông báo đẩy đã đến giờ. */
  push: () => Promise<void>
  /** Nhắc các việc tới giờ và xóa các tin hết hạn. */
  onTheClock: () => Promise<void>
  /** Dọn dẹp và tạo chỉ mục cho các bảng của mục Dữ liệu. Có thể chạy lâu. */
  tendTables: () => Promise<void>
  /** Xóa hẳn những thứ quá hạn trong thùng rác của mục Dữ liệu. */
  emptyTrash: (before?: Date) => Promise<void>
  onLive: (payload: string) => void
  close: () => Promise<void>
}

const subscribers = [queueWebhooks, queueRuns, queueNotifications, queueAutomations]

/** Toàn bộ việc nền của Worker, tách khỏi phần khởi động để kiểm thử được. */
export function createJobs(services: Services, log: Logger): Jobs {
  const runner = createRunner(services, log)
  const sendWebhooks = createWebhookSender(services, log)
  const runAutomations = createAutomationRunner(services, log)
  const sweep = createSweeper(services, log)
  const tune = createTuner(services, log)
  const purge = createPurger(services, log)
  const drain = createLoop(async () => {
    while ((await dispatchEvents(services.db, subscribers)) > 0);
    // Tự động hóa sinh ra tin và lượt gửi mới, nên chia sự kiện thêm một lần nữa.
    await runAutomations()
    while ((await dispatchEvents(services.db, subscribers)) > 0);
    await Promise.all([sendWebhooks(), runner.tick()])
  })

  return {
    drain,
    push: createPushSender(services, log),
    onTheClock: createLoop(async () => {
      await sendReminders(services.db)
      await queueDatedAutomations(services.db)
      await eraseExpired(services)
    }),
    tendTables: createLoop(async () => {
      await sweep()
      await tune()
    }),
    emptyTrash: async (before) => {
      await purge(before)
      await removeOrphanComments(services)
    },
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
