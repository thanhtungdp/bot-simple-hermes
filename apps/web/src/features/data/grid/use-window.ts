import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { type Columns, HEAD, type Range, ROW, rangeOf, scaleOf } from './geometry'

const same = (a: Range, b: Range) =>
  a.base === b.base &&
  a.from === b.from &&
  a.to === b.to &&
  a.left === b.left &&
  a.right === b.right

/** Cuộn mỗi bước ngắn hơn mức này là lăn chuột hoặc vuốt, dài hơn là kéo thanh cuộn. */
const SMALL_STEP = 3000
const IDLE_MS = 160

/**
 * Chỉ vẽ phần đang nhìn thấy. Bảng vừa thì trình duyệt tự cuộn, React chỉ vẽ lại khi có dòng hoặc cột
 * mới ló ra. Bảng triệu dòng có thanh cuộn thu nhỏ theo tỉ lệ: lăn chuột vẫn đi đúng từng điểm ảnh,
 * kéo thanh cuộn thì nhảy theo tỉ lệ, dừng tay thì thanh cuộn được đặt lại cho khớp.
 */
export function useWindow(
  scroller: RefObject<HTMLDivElement | null>,
  layer: RefObject<HTMLDivElement | null>,
  rows: number,
  columns: Columns,
) {
  const [size, setSize] = useState({ width: 1200, height: 800 })
  const { height, ratio, last } = scaleOf(rows, size.height)
  /** `top` là vị trí thật trong bảng, `bar` là vị trí thanh cuộn ứng với nó. */
  const at = useRef({ top: 0, bar: 0 })
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const measure = useCallback((): Range => {
    const left = scroller.current?.scrollLeft ?? 0
    return rangeOf({ ...size, top: at.current.top, left }, rows, columns)
  }, [scroller, size, rows, columns])
  const [range, setRange] = useState(measure)
  const shown = useRef(range)
  shown.current = range

  const draw = useCallback(() => {
    const box = scroller.current
    if (!box || !layer.current) return
    const { top, bar } = at.current
    layer.current.style.transform = `translateY(${shown.current.base * ROW + bar - top}px)`
    const next = measure()
    setRange((current) => (same(current, next) ? current : next))
  }, [scroller, layer, measure])

  const goTo = useCallback(
    (top: number) => {
      const box = scroller.current
      if (!box) return
      const next = Math.max(0, Math.min(last, top))
      box.scrollTop = next / ratio
      at.current = { top: ratio === 1 ? box.scrollTop : next, bar: box.scrollTop }
      draw()
    },
    [scroller, ratio, last, draw],
  )

  const place = useCallback(() => {
    const bar = scroller.current?.scrollTop ?? 0
    const step = bar - at.current.bar
    if (ratio === 1) at.current = { top: bar, bar }
    else if (step !== 0) {
      const top = Math.abs(step) < SMALL_STEP ? at.current.top + step : bar * ratio
      at.current = { top: Math.max(0, Math.min(last, top)), bar }
      clearTimeout(idle.current)
      idle.current = setTimeout(() => goTo(at.current.top), IDLE_MS)
    }
    draw()
  }, [scroller, ratio, last, draw, goTo])

  useLayoutEffect(draw, [draw, range])
  // Số dòng đổi thì tỉ lệ đổi, giữ nguyên dòng đang xem.
  useLayoutEffect(() => {
    goTo(at.current.top)
    return () => clearTimeout(idle.current)
  }, [goTo])

  useLayoutEffect(() => {
    const box = scroller.current
    if (!box) return
    const watch = new ResizeObserver(() =>
      setSize({ width: box.clientWidth, height: box.clientHeight }),
    )
    watch.observe(box)
    return () => watch.disconnect()
  }, [scroller])

  /** Cuộn vừa đủ để thấy một ô. */
  const reveal = useCallback(
    (row: number, col: number) => {
      const box = scroller.current
      if (!box) return
      const { top } = at.current
      const y = row * ROW
      const room = box.clientHeight - HEAD * 2 - ROW
      if (y < top) goTo(y)
      else if (y > top + room) goTo(y - room)
      if (col === 0) return
      const pinned = columns.number + (columns.widths[0] ?? 0)
      const x = columns.number + (columns.lefts[col] ?? 0)
      const width = columns.widths[col] ?? 0
      if (x - pinned < box.scrollLeft) box.scrollLeft = x - pinned
      else if (x + width > box.scrollLeft + box.clientWidth) {
        box.scrollLeft = x + width - box.clientWidth
      }
    },
    [scroller, goTo, columns],
  )
  /** Hàng đang nằm trên cùng khung nhìn. */
  const topLine = useCallback(() => Math.floor(at.current.top / ROW), [])
  return { range, height, place, reveal, topLine }
}
