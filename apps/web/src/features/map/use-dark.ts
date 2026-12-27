import { useSyncExternalStore } from 'react'

const isDark = () => document.documentElement.style.colorScheme === 'dark'
function watch(onChange: () => void) {
  const watcher = new MutationObserver(onChange)
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  return () => watcher.disconnect()
}

/** Giao diện đang tối. Bản đồ nền có hẳn một bộ màu riêng cho giao diện tối. */
export const useDark = () => useSyncExternalStore(watch, isDark)
