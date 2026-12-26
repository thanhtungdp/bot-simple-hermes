import { useEffect, useState } from 'react'
import type { TextStyle } from 'react-native'

/** Đủ để chữ mới tới được ô nhập gốc. */
const AFTER_MS = 32

/**
 * Android đo chiều cao ô nhập theo chữ đang nằm trong ô gốc, mà chữ app vừa đặt thì tới đó sau lần đo. Gửi xong một tin
 * dài, ô vẫn cao như cũ cho tới khi gõ tiếp. Đổi lề phải một chút là máy đo lại, mắt thường không thấy.
 */
export function useRefit(forced: unknown): TextStyle | undefined {
  const [odd, setOdd] = useState(false)
  useEffect(() => {
    if (process.env.EXPO_OS !== 'android' || !forced) return
    const timer = setTimeout(() => setOdd((now) => !now), AFTER_MS)
    return () => clearTimeout(timer)
  }, [forced])
  return odd ? { paddingRight: 0.5 } : undefined
}
