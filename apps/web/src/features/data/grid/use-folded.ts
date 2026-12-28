import { type Folded, toggleFold, UNFOLDED } from '@simple/chat-core'
import { useCallback, useState } from 'react'

const keyOf = (viewId: string) => `simple.folded.${viewId}`
/** Bấm quá nhiều nhóm thì chỉ nhớ các nhóm bấm sau cùng. */
const MAX_KEPT = 500

function read(viewId: string): Folded {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(viewId)) ?? 'null') as Folded | null
    return saved && Array.isArray(saved.except) ? saved : UNFOLDED
  } catch {
    return UNFOLDED
  }
}

/** Nhóm nào đang thu gọn ở một cách xem. Mỗi người tự chọn, nhớ trên máy này. */
export function useFolded(viewId: string) {
  const [folded, setFolded] = useState(() => read(viewId))
  const change = useCallback(
    (next: (old: Folded) => Folded) =>
      setFolded((old) => {
        const { all, except } = next(old)
        const kept = { all, except: except.slice(-MAX_KEPT) }
        localStorage.setItem(keyOf(viewId), JSON.stringify(kept))
        return kept
      }),
    [viewId],
  )
  const toggle = useCallback((id: string) => change((old) => toggleFold(old, id)), [change])
  const foldAll = useCallback((all: boolean) => change(() => ({ all, except: [] })), [change])
  return { folded, toggle, foldAll }
}
