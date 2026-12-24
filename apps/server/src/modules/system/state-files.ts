import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MaintenanceTask, UpdateProgress } from '@simple/contracts'
import type { z } from 'zod'
import type { Config } from '../../platform/config'

/**
 * Trạng thái bảo trì nằm trong file, không nằm trong cơ sở dữ liệu, vì khôi phục sẽ ghi đè cả cơ
 * sở dữ liệu. API và Worker cùng thấy thư mục `control`. Thư mục `host` do máy chủ bên ngoài ghi,
 * các dịch vụ chỉ được đọc.
 */
const paths = ({ DATA_DIR }: Config) => ({
  control: join(DATA_DIR, 'control'),
  task: join(DATA_DIR, 'control', 'task.json'),
  beat: join(DATA_DIR, 'control', 'worker'),
  updateRequest: join(DATA_DIR, 'control', 'update.request'),
  updater: join(DATA_DIR, 'host', 'updater'),
  update: join(DATA_DIR, 'host', 'update.json'),
})

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  )

async function readJson<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
  try {
    return schema.parse(JSON.parse(await readFile(path, 'utf8')))
  } catch {
    return null
  }
}

/** Ghi ra file tạm rồi đổi tên, để bên đọc không bao giờ thấy file viết dở. */
export async function writeWhole(path: string, content: string) {
  const draft = `${path}.${process.pid}.tmp`
  await writeFile(draft, content)
  await rename(draft, path)
}

export const readTask = (config: Config) => readJson(paths(config).task, MaintenanceTask)

export async function writeTask(config: Config, task: Omit<MaintenanceTask, 'at'>) {
  const { control, task: path } = paths(config)
  await mkdir(control, { recursive: true })
  await writeWhole(path, JSON.stringify({ ...task, at: new Date().toISOString() }))
}

export const isBusy = (task: MaintenanceTask | null) =>
  task?.state === 'waiting' || task?.state === 'running'

/** Đang ghi đè dữ liệu, mọi thứ khác phải dừng. */
export const isRestoring = async (config: Config) => {
  const task = await readTask(config)
  return task?.kind === 'restore' && isBusy(task)
}

const BEAT_LIMIT_MS = 60_000

export async function beat(config: Config) {
  const { control, beat: path } = paths(config)
  await mkdir(control, { recursive: true })
  await writeFile(path, '')
}

export async function isWorkerAlive(config: Config) {
  const info = await stat(paths(config).beat).catch(() => undefined)
  return info !== undefined && Date.now() - info.mtimeMs < BEAT_LIMIT_MS
}

export const canUpdate = (config: Config) => exists(paths(config).updater)

/** Một bước lâu hơn mức này thì coi như máy chủ đã tắt giữa chừng. */
const UPDATE_LIMIT_MS = 3_600_000

export async function readUpdate(config: Config): Promise<UpdateProgress | null> {
  const progress = await readJson(paths(config).update, UpdateProgress)
  const stuck =
    progress?.state === 'running' && Date.now() - Date.parse(progress.at) > UPDATE_LIMIT_MS
  return stuck ? { ...progress, state: 'failed' } : progress
}

export const requestUpdate = (config: Config) => writeWhole(paths(config).updateRequest, '')
