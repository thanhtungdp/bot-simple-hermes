import { type RefObject, useEffect, useState } from 'react'
import type { VListHandle } from 'virtua'

const STEP = 200

/**
 * Danh sách thẻ rất dài: mở thêm từng đoạn khi cuộn gần tới cuối. Trả về số mục đang mở và hàm gọi
 * mỗi lần cuộn, hàm này báo lại khoảng đang nhìn thấy.
 */
export function useGrowing(
  list: RefObject<VListHandle | null>,
  count: number,
  onRange: (from: number, to: number) => void,
) {
  const [limit, setLimit] = useState(STEP)
  const shown = Math.min(count, limit)
  const onScroll = () => {
    const handle = list.current
    if (!handle) return
    const from = handle.findItemIndex(handle.scrollOffset)
    const to = handle.findItemIndex(handle.scrollOffset + handle.viewportSize)
    onRange(from, to)
    if (to > shown - STEP / 4 && shown < count) setLimit(shown + STEP)
  }
  // Lần đầu chưa cuộn nên tự báo một lần, và báo lại khi số mục đổi.
  useEffect(onScroll, [shown])
  return { shown, onScroll }
}
