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
