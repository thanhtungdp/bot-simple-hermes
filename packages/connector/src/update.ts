import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PROGRAM, writeSafely } from './home'

const TIMEOUT_MS = 30_000
const hashOf = (data: Buffer) => createHash('sha256').update(data).digest('hex')

/**
 * Lấy bản Connector đi kèm máy chủ Simple, để hai đầu luôn hiểu nhau sau khi Simple cập nhật.
 * Trả về `true` khi vừa thay bản mới và cần chạy lại.
 */
export async function updateFrom(server: string): Promise<boolean> {
  let mine: string
  try {
    mine = hashOf(readFileSync(PROGRAM))
  } catch {
    return false
  }
  const url = `${server}/connect/connector.cjs`
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const response = await fetch(url, { headers: { 'if-none-match': `"${mine}"` }, signal })
  if (response.status !== 200) return false
  const next = Buffer.from(await response.arrayBuffer())
  const promised = response.headers.get('x-content-sha256')
  // Tải dở hoặc nhận nhầm trang báo lỗi thì giữ bản đang chạy.
  if (hashOf(next) !== promised || promised === mine) return false
  writeSafely(PROGRAM, next, 0o700)
  return true
}
