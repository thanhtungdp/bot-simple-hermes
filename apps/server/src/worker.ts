import { listen } from '@simple/db'
import { createJobs } from './jobs'
import { removeUnsentFiles } from './modules/files'
import { beat, createMaintenance } from './modules/system'
import { onShutdown, startRuntime } from './platform/bootstrap'
import { cleanup } from './platform/cleanup'
import { LIVE_CHANNEL } from './platform/live'
import { EVENTS_CHANNEL } from './platform/outbox'

const POLL_MS = 5_000
/** Thông báo đẩy hẹn giờ vài giây sau, nên cần nhịp riêng nhanh hơn. */
const PUSH_MS = 1_000
/** Nhắc hẹn và tin tự xóa không trễ quá chừng này. */
const CLOCK_MS = 10_000
/** Cách xem mới của bảng lớn được tăng tốc sau tối đa chừng này. */
const TABLES_MS = 60_000
const CLEANUP_MS = 3_600_000
const MAINTENANCE_MS = 2_000
const BEAT_MS = 20_000

const { services, database, log } = await startRuntime('worker')
const jobs = createJobs(services, log)

const run = (task: () => Promise<unknown>) => {
  task().catch((error) => log.error({ err: error }, 'Worker lỗi, sẽ thử lại'))
}
const drain = () => run(jobs.drain)
const clean = () => {
  run(() => cleanup(services.db, services.config))
  run(() => removeUnsentFiles(services))
  run(() => jobs.emptyTrash())
}
const onError = (error: unknown) =>
  log.warn({ err: error }, 'Mất kết nối nghe sự kiện, đang nối lại')

// NOTIFY giúp xử lý ngay. Vòng quét định kỳ lo các lượt gửi lại và lời báo bị lỡ.
const url = services.config.DATABASE_URL
const listeners = [
  listen(url, EVENTS_CHANNEL, { onNotify: drain, onReady: drain, onError }),
  listen(url, LIVE_CHANNEL, { onNotify: jobs.onLive, onError }),
]
const poll = setInterval(drain, POLL_MS)
const pushTimer = setInterval(() => run(jobs.push), PUSH_MS)
const clockTimer = setInterval(() => run(jobs.onTheClock), CLOCK_MS)
const tableTimer = setInterval(() => run(jobs.tendTables), TABLES_MS)
const cleanTimer = setInterval(clean, CLEANUP_MS)
clean()

/** Nghỉ hết việc nền. Dùng khi tắt Worker và trước khi thay dữ liệu bằng một bản sao lưu. */
const stopWork = async () => {
  for (const timer of [poll, pushTimer, clockTimer, tableTimer, cleanTimer]) clearInterval(timer)
  await Promise.all(listeners.map((listener) => listener.close()))
  await jobs.close()
}
const maintenance = createMaintenance(services, log, {
  pause: stopWork,
  // Docker tự chạy lại Worker.
  restart: () => process.exit(0),
})
setInterval(() => run(maintenance.tick), MAINTENANCE_MS)
setInterval(() => run(() => beat(services.config)), BEAT_MS)
run(() => beat(services.config))
log.info('worker đã chạy')

onShutdown(log, async () => {
  await stopWork()
  await database.close()
})
