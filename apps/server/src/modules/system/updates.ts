import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { writeSetting } from '../../platform/settings'

const TIMEOUT_MS = 10_000
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/

/** Chỉ đọc số phiên bản từ kho mã công khai, không gửi gì của công ty. */
async function fetchLatest(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  const { version } = (await response.json()) as { version?: unknown }
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) {
    throw new Error('Không đọc được số phiên bản')
  }
  return version
}

/** Không tới được kho mã thì ghi lại bản đang biết, để lần sau mới thử tiếp. */
export async function checkLatestVersion(services: Services, log: Logger): Promise<boolean> {
  try {
    const version = await fetchLatest(services.config.UPDATE_CHECK_URL)
    const checkedAt = new Date().toISOString()
    await services.db.transaction((tx) => writeSetting(tx, 'latestVersion', { version, checkedAt }))
    return true
  } catch (error) {
    log.warn({ err: error }, 'Chưa kiểm tra được bản mới')
    return false
  }
}
