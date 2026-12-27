import { type Folded, GroupLines, type RowsState } from '@simple/chat-core'
import { useMemo } from 'react'
import { boxOf, type Selection } from './selection'

const NOTHING = new GroupLines({ levels: 1, groups: [] }, { all: false, except: [] })

/** Hàng nào trên lưới là dòng nào, khi lưới có thể đang gom nhóm và thu gọn. */
export function useLines(
  { groups, count }: Pick<RowsState, 'groups' | 'count'>,
  folded: Folded,
  grouped: boolean,
) {
  // Chưa biết các nhóm thì để trống, không vẽ các dòng rời rồi mới chèn tiêu đề vào giữa.
  const lines = useMemo(() => {
    if (!grouped) return undefined
    if (!groups) return NOTHING
    return groups.levels > 0 ? new GroupLines(groups, folded) : undefined
  }, [groups, folded, grouped])
  return { lines, total: lines ? lines.count : (count ?? 0) }
}

/** Vùng chọn không vượt qua chỗ thu gọn, để không ai sửa hay xóa nhầm các dòng không nhìn thấy. */
export function keptIn(
  lines: GroupLines | undefined,
  before: Selection | null,
  next: Selection,
): Selection | null {
  if (!lines) return next
  const { top, bottom } = boxOf(next)
  if (top !== bottom) {
    const [first, last] = lines.runAt(next.anchor.row)
    const row = Math.max(first, Math.min(last, next.focus.row))
    return { ...next, focus: { ...next.focus, row } }
  }
  if (lines.isShown(top)) return next
  const way = top >= (before?.anchor.row ?? 0) ? 1 : -1
  const row = lines.nearest(top, way) ?? lines.nearest(top, way > 0 ? -1 : 1)
  if (row === undefined) return null
  return { anchor: { ...next.anchor, row }, focus: { ...next.focus, row } }
}
