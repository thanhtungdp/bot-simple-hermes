import type { BackupReason, MaintenanceTask } from '@simple/contracts'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { readSetting } from '../../platform/settings'
import { createBackup, listBackups, restoreBackup } from './backup/backups'
import { isBusy, readTask, writeTask } from './state-files'
import { checkLatestVersion } from './updates'

const BACKUP_HOUR = 2
const DAY_MS = 86_400_000
/** Sao lưu đêm bị hỏng thì chờ một giờ rồi thử lại. */
const RETRY_MS = 3_600_000

/** Ngày của đêm sao lưu gần nhất, tính theo giờ địa phương. Trước 2 giờ sáng vẫn là đêm hôm trước. */
export function backupNight(at: Date, timeZone: string): string {
  const shifted = new Date(at.getTime() - BACKUP_HOUR * 3_600_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(shifted)
}

export interface Maintenance {
  /** Chạy việc đang chờ hoặc tới giờ. Gọi đều đặn. */
  tick: () => Promise<void>
}

export function createMaintenance(
  services: Services,
  log: Logger,
  hooks: {
    /** Dừng mọi việc nền trước khi thay dữ liệu. */
    pause: () => Promise<void>
    /** Khởi động lại Worker, để không còn gì trong bộ nhớ thuộc về dữ liệu cũ. */
    restart: () => void
  },
): Maintenance {
  const { config } = services
  let running = false
  let started = false
  let retryAt = 0

  const attempt = async (
    kind: MaintenanceTask['kind'],
    backupId: string | null,
    work: () => Promise<string>,
  ) => {
    await writeTask(config, { kind, backupId, state: 'running', error: null })
    try {
      const done = await work()
      await writeTask(config, { kind, backupId: done, state: 'done', error: null })
      log.info({ kind, backupId: done }, 'bảo trì xong')
    } catch (error) {
      retryAt = Date.now() + RETRY_MS
      log.error({ err: error, kind }, 'bảo trì không xong')
      const reason = (error as { code?: string }).code === 'ENOSPC' ? 'disk-full' : 'unexpected'
      await writeTask(config, { kind, backupId, state: 'failed', error: reason })
    }
  }
  const backUp = (reason: BackupReason) =>
    attempt('backup', null, async () => (await createBackup(services, reason)).id)
  const restore = async (id: string) => {
    await attempt('restore', id, async () => {
      await hooks.pause()
      await createBackup(services, 'before-restore', id)
      await restoreBackup(services, id)
      return id
    })
    hooks.restart()
  }

  const isNightlyDue = async () => {
    const { nightlyBackup, timeZone } = await readSetting(services.db, 'system')
    if (!nightlyBackup || Date.now() < retryAt) return false
    const last = (await listBackups(config)).find(({ reason }) => reason === 'nightly')
    if (!last) return true
    return backupNight(new Date(last.createdAt), timeZone) !== backupNight(new Date(), timeZone)
  }
  const isCheckDue = async () => {
    const [{ checkUpdates }, latest] = await Promise.all([
      readSetting(services.db, 'system'),
      readSetting(services.db, 'latestVersion'),
    ])
    return checkUpdates && Date.now() - Date.parse(latest?.checkedAt ?? '1970-01-01') > DAY_MS
  }

  const pass = async () => {
    const task = await readTask(config)
    if (!started) {
      started = true
      // Worker bị tắt giữa chừng. Dữ liệu vẫn nguyên vì mỗi việc chỉ có hiệu lực khi đã xong.
      if (task?.state === 'running') {
        await writeTask(config, { ...task, state: 'failed', error: 'interrupted' })
        return
      }
    }
    if (task && isBusy(task)) {
      if (task.kind === 'backup') await backUp('manual')
      else if (task.backupId) await restore(task.backupId)
      return
    }
    if (await isNightlyDue()) await backUp('nightly')
    if (await isCheckDue()) await checkLatestVersion(services, log)
  }
  return {
    tick: async () => {
      if (running) return
      running = true
      try {
        await pass()
      } finally {
        running = false
      }
    },
  }
}
