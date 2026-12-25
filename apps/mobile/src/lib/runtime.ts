/** Chạy trước mọi thứ khác: bù những phần của trình duyệt mà lõi chat cần. */
import * as Crypto from 'expo-crypto'
import 'expo-sqlite/localStorage/install'

const { crypto } = globalThis as { crypto?: Crypto }
if (!crypto?.randomUUID) {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { ...crypto, randomUUID: Crypto.randomUUID },
  })
}

if (!AbortSignal.timeout) {
  AbortSignal.timeout = (ms) => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(), ms)
    return controller.signal
  }
}

/** Máy chạy JavaScript của app chưa có hai hàm chép mảng này, dù trình duyệt đã có từ lâu. */
const missing = {
  toSorted<T>(this: T[], compare?: (a: T, b: T) => number) {
    return [...this].sort(compare)
  },
  with<T>(this: T[], index: number, value: T) {
    const copy = [...this]
    copy[index < 0 ? copy.length + index : index] = value
    return copy
  },
}
for (const [name, value] of Object.entries(missing)) {
  if (name in Array.prototype) continue
  Object.defineProperty(Array.prototype, name, { value, configurable: true, writable: true })
}
