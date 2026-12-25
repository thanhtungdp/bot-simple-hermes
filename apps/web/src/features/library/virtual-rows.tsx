import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

/** Vẽ sẵn thêm chừng này ở hai đầu, để cuộn nhanh không thấy khoảng trắng. */
const OVERDRAW = 600
/** Còn cách đáy chừng này thì tải trang kế tiếp. */
const NEAR_END = 1_500

/** Hàng đầu tiên có mép dưới vượt qua `y`. */
function rowAt(tops: number[], y: number): number {
  let low = 0
  let high = tops.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if ((tops[middle + 1] ?? Number.POSITIVE_INFINITY) > y) high = middle
    else low = middle + 1
  }
  return low
}

/** Danh sách rất dài mà mọi hàng đều biết trước chiều cao: chỉ những hàng đang thấy có trên trang. */
export function VirtualRows<T extends { key: string }>(props: {
  rows: T[]
  heightOf: (row: T, width: number) => number
  onEnd: () => void
  startAt?: number
  onScroll?: (top: number) => void
  className?: string
  children: (row: T) => ReactNode
}) {
  const { rows, heightOf, onEnd, startAt = 0, onScroll } = props
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ top: startAt, height: 0, width: 0 })
  useLayoutEffect(() => {
    const [outer, content] = [box.current, inner.current]
    if (!outer || !content) return
    const measure = () =>
      setView((known) => ({
        ...known,
        height: outer.clientHeight,
        width: content.clientWidth,
      }))
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(outer)
    return () => watcher.disconnect()
  }, [])
  const { tops, total } = useMemo(() => {
    let sum = 0
    const starts = rows.map((row) => {
      const top = sum
      sum += heightOf(row, view.width)
      return top
    })
    return { tops: starts, total: sum }
  }, [rows, heightOf, view.width])
  // Về đúng chỗ cũ, chỉ một lần khi đã biết chiều cao.
  const restored = useRef(false)
  useLayoutEffect(() => {
    if (restored.current || view.width === 0 || !box.current) return
    restored.current = true
    box.current.scrollTop = startAt
  }, [view.width, startAt])
  const nearEnd = view.height > 0 && view.top + view.height > total - NEAR_END
  useEffect(() => {
    if (nearEnd) onEnd()
  }, [nearEnd, rows, onEnd])
  const from = rowAt(tops, view.top - OVERDRAW)
  const to = rowAt(tops, view.top + view.height + OVERDRAW)
  return (
    <div
      ref={box}
      className={`min-h-0 flex-1 overflow-y-auto ${props.className ?? ''}`}
      onScroll={({ currentTarget: { scrollTop } }) => {
        setView((known) => ({ ...known, top: scrollTop }))
        onScroll?.(scrollTop)
      }}
    >
      <div ref={inner} className="relative" style={{ height: total }}>
        {view.width > 0 &&
          rows.slice(from, to + 1).map((row, at) => (
            <div
              key={row.key}
              className="absolute inset-x-0"
              style={{ top: tops[from + at], height: heightOf(row, view.width) }}
            >
              {props.children(row)}
            </div>
          ))}
      </div>
    </div>
  )
}
