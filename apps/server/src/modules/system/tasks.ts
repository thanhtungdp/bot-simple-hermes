import { AppError } from '../../kernel/errors'
import type { Config } from '../../platform/config'
import { isBusy, readTask } from './state-files'

export async function assertIdle(config: Config) {
  if (isBusy(await readTask(config))) {
    throw new AppError('conflict', 'Đang có một việc bảo trì khác. Chờ việc đó xong nhé')
  }
}
