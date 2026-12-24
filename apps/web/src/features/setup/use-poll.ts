import { useCallback, useEffect, useState } from 'react'

const GAP_MS = 2_500

/** Đọc một lần khi mở, rồi đọc lại đều đặn trong lúc `busy` còn đúng. */
export function usePoll<T>(read: () => Promise<T>, busy: (value: T) => boolean) {
  const [value, setValue] = useState<T>()
  const [error, setError] = useState<unknown>()
  const refresh = useCallback(async () => {
    try {
      setValue(await read())
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }, [read])
  useEffect(() => void refresh(), [refresh])
  const waiting = value !== undefined && busy(value)
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => void refresh(), GAP_MS)
    return () => clearInterval(timer)
  }, [waiting, refresh])
  return { value, error, refresh }
}
