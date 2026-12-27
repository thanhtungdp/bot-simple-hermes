import { useReactFlow } from '@xyflow/react'
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { startEdgePan } from './edge-pan'
import type { ChartNode } from './nodes'
import { markTarget } from './use-drop'

const FAR = 6
const HOLD_MS = 180

export type ChipTarget =
  | { seatId: string }
  /** Ngoài mọi ghế: chỗ trên nền vẽ. */
  | { x: number; y: number }

/**
 * Kéo một người từ chỗ "Chưa có ghế" lên sơ đồ. Vuốt theo chiều `scroll` thì vẫn cuộn, vì
 * `touch-action` để trình duyệt giữ chiều đó và chỉ giao chiều còn lại cho ở đây. Giữ yên một chút rồi
 * kéo thì hướng nào cũng được.
 */
export function useChipDrag(props: {
  root: RefObject<HTMLElement | null>
  scroll: 'x' | 'y'
  onDrop: (holderId: string, target: ChipTarget) => void
}) {
  const { root, scroll, onDrop } = props
  const flow = useReactFlow<ChartNode>()
  const [lifted, setLifted] = useState<string>()
  const ghost = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x0: number; y0: number; x: number; y: number; stop?: () => void }>(
    undefined,
  )

  const under = () => {
    const { x = 0, y = 0 } = drag.current ?? {}
    const element = document.elementFromPoint(x, y)
    if (!element || !root.current?.contains(element)) return undefined
    return {
      element,
      seatId: element.closest<HTMLElement>('[data-seat]')?.dataset.seat,
      onCanvas: Boolean(element.closest('.react-flow__pane, .react-flow__node')),
    }
  }
  const follow = () => {
    const now = drag.current
    if (!now) return
    if (ghost.current) {
      ghost.current.style.transform = `translate(${now.x}px, ${now.y}px) translate(-50%, -70%)`
    }
    const seatId = under()?.seatId
    markTarget(root.current, seatId ? `[data-seat="${seatId}"]` : null)
  }
  const lift = (id: string, touch: boolean) => {
    const now = drag.current
    if (!now || now.stop || !root.current) return
    if (touch) navigator.vibrate?.(12)
    now.stop = startEdgePan({ flow, root: root.current, point: () => now, moved: follow })
    setLifted(id)
    requestAnimationFrame(follow)
  }
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)
  const finish = () => {
    clearTimeout(hold.current)
    drag.current?.stop?.()
    drag.current = undefined
    setLifted(undefined)
    markTarget(root.current, null)
  }

  useEffect(() => {
    const element = root.current
    // Đã cầm người lên thì danh sách không được cuộn theo tay nữa.
    const still = (event: TouchEvent) => {
      if (drag.current?.stop && event.cancelable) event.preventDefault()
    }
    element?.addEventListener('touchmove', still, { passive: false })
    return () => element?.removeEventListener('touchmove', still)
  }, [root])

  /** Vừa thả xong thì không tính là bấm. */
  const dropped = useRef(false)
  const chip = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary) return
      dropped.current = false
      const { clientX: x, clientY: y } = event
      drag.current = { x0: x, y0: y, x, y }
      // Chụp con trỏ ngay, để kéo nhanh ra khỏi danh sách vẫn nhận được cử động.
      event.currentTarget.setPointerCapture(event.pointerId)
      if (event.pointerType === 'touch') hold.current = setTimeout(() => lift(id, true), HOLD_MS)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const now = drag.current
      if (!now) return
      now.x = event.clientX
      now.y = event.clientY
      if (!now.stop) {
        const across = Math.abs(now.x - now.x0)
        const up = Math.abs(now.y - now.y0)
        if (Math.hypot(across, up) < FAR) return
        const touch = event.pointerType === 'touch'
        if (touch && (scroll === 'x' ? across > up : up > across)) return finish()
        clearTimeout(hold.current)
        lift(id, touch)
      }
      follow()
    },
    onPointerUp: () => {
      if (drag.current?.stop) {
        const { x, y, x0, y0 } = drag.current
        // Giữ rồi thả tại chỗ thì vẫn là bấm.
        dropped.current = Math.hypot(x - x0, y - y0) >= FAR
        const spot = under()
        if (spot?.seatId) onDrop(id, { seatId: spot.seatId })
        else if (spot?.onCanvas) onDrop(id, flow.screenToFlowPosition({ x, y }))
      }
      finish()
    },
    onPointerCancel: finish,
    onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (!dropped.current) return
      dropped.current = false
      event.preventDefault()
      event.stopPropagation()
    },
  })
  return { chip, lifted, ghost }
}
