import {
  checkForUpdateAsync,
  fetchUpdateAsync,
  isEnabled,
  reloadAsync,
  useUpdates,
} from 'expo-updates'
import { useEffect } from 'react'
import { AppState } from 'react-native'

const EVERY_MS = 15 * 60_000
let checkedAt = Date.now()

async function refresh() {
  const { isAvailable } = await checkForUpdateAsync()
  if (isAvailable) await fetchUpdateAsync()
}

/**
 * Bản mới tự tải ngầm khi mở app, và khi quay lại app sau một lúc. Tải xong thì mời khởi động lại,
 * không bấm cũng không sao: lần mở app sau sẽ tự dùng bản mới.
 */
export function useUpdate() {
  const { isUpdatePending } = useUpdates()
  useEffect(() => {
    if (!isEnabled) return
    const watch = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - checkedAt < EVERY_MS) return
      checkedAt = Date.now()
      // Mất mạng thì thôi, lần sau thử lại.
      void refresh().catch(() => {})
    })
    return () => watch.remove()
  }, [])
  return isUpdatePending ? () => void reloadAsync().catch(() => {}) : undefined
}
