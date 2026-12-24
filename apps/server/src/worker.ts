import { listen } from '@simple/db'
import { createWebhookWorker } from './modules/webhooks'
import { onShutdown, startRuntime } from './platform/bootstrap'
import { cleanup } from './platform/cleanup'
import { EVENTS_CHANNEL } from './platform/outbox'

const POLL_MS = 5_000
const CLEANUP_MS = 3_600_000

const { services, database, log } = await startRuntime('worker')
const webhooks = createWebhookWorker(services, log)

const run = (task: () => Promise<unknown>) => {
  task().catch((error) => log.error({ err: error }, 'Worker lỗi, sẽ thử lại'))
}
const drain = () => run(webhooks.drain)
const clean = () => run(() => cleanup(services.db, services.config))

// NOTIFY giúp gửi ngay. Vòng quét định kỳ lo các lượt gửi lại và lời báo bị lỡ.
const listener = listen(services.config.DATABASE_URL, EVENTS_CHANNEL, {
  onNotify: drain,
  onReady: drain,
  onError: (error) => log.warn({ err: error }, 'Mất kết nối nghe sự kiện, đang nối lại'),
})
const poll = setInterval(drain, POLL_MS)
const cleanTimer = setInterval(clean, CLEANUP_MS)
clean()
log.info('worker đã chạy')

onShutdown(log, async () => {
  clearInterval(poll)
  clearInterval(cleanTimer)
  await listener.close()
  await webhooks.drain()
  await database.close()
})
