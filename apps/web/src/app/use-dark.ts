import { appearance } from '@simple/chat-core'
import { useSyncExternalStore } from 'react'
import { useStore } from 'zustand'

const system = window.matchMedia('(prefers-color-scheme: dark)')
const watch = (notify: () => void) => {
  system.addEventListener('change', notify)
  return () => system.removeEventListener('change', notify)
}

export const isDark = (mode = appearance.getState().mode) =>
  mode === 'dark' || (mode === 'auto' && system.matches)

/** Đang hiện nền tối hay không, đổi ngay khi máy đổi theo giờ. */
export function useDark(): boolean {
  const mode = useStore(appearance, (state) => state.mode)
  return useSyncExternalStore(watch, () => isDark(mode))
}
