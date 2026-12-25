import { appearance } from '@simple/chat-core'
import { useEffect } from 'react'
import { Appearance, useColorScheme } from 'react-native'
import { useStore } from 'zustand'

/** Đang hiện nền tối hay không. */
export function useDark(): boolean {
  const mode = useStore(appearance, (state) => state.mode)
  const system = useColorScheme()
  return mode === 'dark' || (mode === 'auto' && system === 'dark')
}

/** Hộp thoại, bảng chọn giờ và bàn phím của máy cũng đổi sáng tối theo app. */
export function useSystemAppearance() {
  const mode = useStore(appearance, (state) => state.mode)
  useEffect(() => {
    // Bản chạy trong trình duyệt, dùng để thử, không có hàm này.
    if (process.env.EXPO_OS !== 'web') {
      Appearance.setColorScheme(mode === 'auto' ? 'unspecified' : mode)
    }
  }, [mode])
}
