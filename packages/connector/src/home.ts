import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'

/** Mọi thứ của Connector nằm trong một thư mục, xóa thư mục là sạch. */
export const HOME = process.env.SIMPLE_CONNECTOR_HOME ?? join(homedir(), '.simple-connector')
export const PROGRAM = join(HOME, 'connector.cjs')
const LAUNCHER = join(HOME, 'simple-connector')
/** Lệnh bật Connector. File chạy do lệnh cài tạo ra tự tìm Node.js khác khi bản đang dùng bị gỡ. */
export const launchCommand = () => (existsSync(LAUNCHER) ? [LAUNCHER] : [process.execPath, PROGRAM])
export const LOG = join(HOME, 'connector.log')
/** Trình quản lý dịch vụ đặt biến này, để biết có ai chạy lại chương trình khi nó dừng hay không. */
export const SERVICE_ENV = 'SIMPLE_CONNECTOR_SERVICE'
const CONFIG = join(HOME, 'config.json')

const Config = z.object({ server: z.url(), token: z.string().min(20) })
export type Config = z.infer<typeof Config>

export function readConfig(): Config | undefined {
  try {
    return Config.parse(JSON.parse(readFileSync(CONFIG, 'utf8')))
  } catch {
    return undefined
  }
}

/** Ghi ra file tạm rồi đổi tên, để mất điện giữa chừng không để lại file hỏng. */
export function writeSafely(path: string, content: string | Buffer, mode = 0o600) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 })
  const draft = `${path}.moi`
  writeFileSync(draft, content, { mode })
  renameSync(draft, path)
}

export const saveConfig = (config: Config) => writeSafely(CONFIG, JSON.stringify(config))
