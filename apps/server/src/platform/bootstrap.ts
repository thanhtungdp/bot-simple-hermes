import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createDatabase, type Database, runMigrations } from '@simple/db'
import { type Config, loadConfig } from './config'
import { createSecretBox } from './crypto'
import { createLogger, type Logger } from './logger'
import type { Services } from './services'
import { createS3Storage } from './storage'

export interface Runtime {
  services: Services
  database: Database
  log: Logger
}

function migrationsDir(config: Config): string {
  if (config.MIGRATIONS_DIR) return config.MIGRATIONS_DIR
  const candidates = ['../migrations', '../../../../packages/db/migrations'].map((path) =>
    fileURLToPath(new URL(path, import.meta.url)),
  )
  const found = candidates.find(existsSync)
  if (!found) throw new Error('Không tìm thấy thư mục migrations')
  return found
}

export const migrate = (config: Config) => runMigrations(config.DATABASE_URL, migrationsDir(config))

export async function startRuntime(service: string): Promise<Runtime> {
  const config = loadConfig()
  const log = await createLogger(config, service)
  const database = createDatabase(config.DATABASE_URL)
  database.pool.on('error', (error) => log.error({ err: error }, 'Kết nối PostgreSQL lỗi'))
  return {
    services: {
      config,
      db: database.db,
      secrets: createSecretBox(config.APP_SECRET),
      storage: createS3Storage(config),
    },
    database,
    log,
  }
}

/** Dừng êm: ngừng nhận việc mới, chờ việc đang làm, rồi mới đóng kết nối. */
export function onShutdown(log: Logger, stop: () => Promise<void>) {
  let stopping = false
  const handle = async (signal: string) => {
    if (stopping) return
    stopping = true
    log.info({ signal }, 'đang dừng')
    setTimeout(() => process.exit(1), 20_000).unref()
    try {
      await stop()
      process.exit(0)
    } catch (error) {
      log.error({ err: error }, 'dừng chưa êm')
      process.exit(1)
    }
  }
  process.on('SIGTERM', handle)
  process.on('SIGINT', handle)
}
