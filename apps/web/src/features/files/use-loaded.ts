import { useEffect, useState } from 'react'

/** Tải dữ liệu cho một khung xem. Lỗi được ném lên `ViewerBoundary` để hiện một kiểu thống nhất. */
export function useLoaded<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<{ key: string; value?: T; error?: unknown }>()
  // Chỉ tải lại khi đổi khóa
  useEffect(() => {
    const abort = new AbortController()
    load(abort.signal).then(
      (value) => !abort.signal.aborted && setState({ key, value }),
      (error) => !abort.signal.aborted && setState({ key, error }),
    )
    return () => abort.abort()
  }, [key])
  if (state?.key !== key) return undefined
  if (state.error) throw state.error
  return state.value
}
