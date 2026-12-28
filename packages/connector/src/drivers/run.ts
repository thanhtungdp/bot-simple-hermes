import { execFile } from 'node:child_process'
import { accessSync, constants } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

/** Dịch vụ nền không có đường dẫn đầy đủ như lúc mở Terminal, nên phải tìm thêm các chỗ hay cài. */
const usual = () => [
  join(homedir(), '.local/bin'),
  join(homedir(), 'bin'),
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
]

export const searchPath = () => [
  ...new Set([...(process.env.PATH ?? '').split(delimiter).filter(Boolean), ...usual()]),
]

export const agentEnv = () => ({ ...process.env, PATH: searchPath().join(delimiter) })

export function findProgram(name: string): string | undefined {
  return searchPath()
    .map((folder) => join(folder, name))
    .find((path) => {
      try {
        accessSync(path, constants.X_OK)
        return true
      } catch {
        return false
      }
    })
}

export interface Output {
  /** `null` khi bị ngắt vì quá giờ hoặc không chạy được. */
  code: number | null
  stdout: string
}

export const run = (program: string, args: string[], timeout: number): Promise<Output> =>
  new Promise((resolve) => {
    const options = { env: agentEnv(), timeout, maxBuffer: 1024 * 1024 }
    const child = execFile(program, args, options, (error, stdout) => {
      const code = !error ? 0 : typeof error.code === 'number' ? error.code : null
      resolve({ code, stdout })
    })
    child.stdin?.end()
  })
