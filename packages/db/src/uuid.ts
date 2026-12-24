import { randomBytes } from 'node:crypto'

const COUNTER_LIMIT = 0x1000
/** Bộ đếm bắt đầu ở nửa dưới để còn chỗ tăng trong cùng mili giây. */
const COUNTER_START = 0x800

let lastTime = 0
let counter = 0

/**
 * UUID v7: 48 bit thời gian ở đầu nên chỉ mục luôn chèn về cuối. 12 bit sau đó là bộ đếm (RFC 9562,
 * mục 6.2), nên các mã tạo trong cùng mili giây vẫn xếp đúng thứ tự tạo.
 */
export function uuidv7(): string {
  const bytes = randomBytes(16)
  const now = Date.now()
  if (now > lastTime) {
    lastTime = now
    counter = bytes.readUInt16BE(6) % COUNTER_START
  } else if (++counter === COUNTER_LIMIT) {
    lastTime++
    counter = 0
  }
  bytes.writeUIntBE(lastTime, 0, 6)
  bytes.writeUInt16BE(0x7000 | counter, 6)
  bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f)
  const hex = bytes.toString('hex')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}
