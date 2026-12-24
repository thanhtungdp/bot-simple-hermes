import { useSyncExternalStore } from 'react'

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => matchMedia(query).matches,
  )
}

export type Columns = 1 | 2 | 3

/** Máy gập có bản lề luôn được chia hai cột, mỗi nửa màn hình một cột. */
export function useColumns(): Columns {
  const wide = useMedia('(min-width: 1180px)')
  const medium = useMedia('(min-width: 600px)')
  const hinged = useMedia('(horizontal-viewport-segments: 2)')
  if (hinged) return 2
  if (wide) return 3
  return medium ? 2 : 1
}
