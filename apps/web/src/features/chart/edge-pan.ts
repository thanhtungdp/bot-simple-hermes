import type { ReactFlowInstance } from '@xyflow/react'
import type { ChartNode } from './nodes'

export type Flow = ReactFlowInstance<ChartNode>

const EDGE = 44
const SPEED = 14

/** Kéo tới sát mép thì nền tự trôi. Càng sát mép càng nhanh. */
const pull = (at: number, from: number, to: number) => {
  if (at < from + EDGE) return Math.min(1, (from + EDGE - at) / EDGE) * SPEED
  if (at > to - EDGE) return -Math.min(1, (at - to + EDGE) / EDGE) * SPEED
  return 0
}

/** Chạy đều trong lúc kéo. `moved` được gọi sau mỗi lần nền trôi. Trả về hàm dừng. */
export function startEdgePan(options: {
  flow: Flow
  root: HTMLElement
  point: () => { x: number; y: number }
  moved: () => void
}) {
  const { flow, root, point, moved } = options
  let frame = 0
  const step = () => {
    frame = requestAnimationFrame(step)
    const { left, right, top, bottom } = root.getBoundingClientRect()
    const { x, y } = point()
    // Còn ở ngoài nền vẽ, ví dụ trên hàng người chưa có ghế, thì chưa trôi.
    if (x < left || x > right || y < top || y > bottom) return
    const dx = pull(x, left, right)
    const dy = pull(y, top, bottom)
    if (!dx && !dy) return
    const view = flow.getViewport()
    void flow.setViewport({ ...view, x: view.x + dx, y: view.y + dy })
    moved()
  }
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}
