import { useRef, useState } from 'react'

/** Chạy một việc mỗi lúc, nhớ đang bận và lỗi cuối. */
export function useTask() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()
  const running = useRef(false)
  return {
    busy,
    error,
    run: async (task: () => Promise<unknown>) => {
      if (running.current) return
      running.current = true
      setBusy(true)
      setError(undefined)
      try {
        await task()
      } catch (caught) {
        setError(caught)
      } finally {
        running.current = false
        setBusy(false)
      }
    },
  }
}
