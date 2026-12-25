import { AppError, notFound } from '../../kernel/errors'
import type { Config } from '../../platform/config'
import { listBackups } from './backup/backups'
import { isBusy, readTask, writeTask } from './state-files'

export async function assertIdle(config: Config) {
  if (isBusy(await readTask(config))) {
    throw new AppError('conflict', 'Đang có một việc bảo trì khác. Chờ việc đó xong nhé')
  }
}

/** Chỉ ghi yêu cầu, Worker mới là bên thay dữ liệu. */
export async function requestRestore(config: Config, id: string) {
  await assertIdle(config)
  if (!(await listBackups(config)).some((item) => item.id === id)) throw notFound('bản sao lưu')
  await writeTask(config, { kind: 'restore', backupId: id, state: 'waiting', error: null })
}

const CHECK_MS = 1_000

/** Dành cho lệnh chạy trên máy chủ: yêu cầu rồi chờ tới khi có kết quả. */
export async function restoreAndWait(config: Config, id: string) {
  await requestRestore(config, id)
  let task = await readTask(config)
  while (isBusy(task)) {
    await new Promise((resolve) => setTimeout(resolve, CHECK_MS))
    task = await readTask(config)
  }
  if (task?.state !== 'done') throw new Error('Khôi phục không xong. Xem log của worker')
}
