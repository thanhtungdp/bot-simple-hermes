import { useReactFlow } from '@xyflow/react'
import { type RefObject, useEffect, useRef } from 'react'
import { type Flow, startEdgePan } from './edge-pan'
import type { ChartNode } from './nodes'
import type { Dropped } from './use-drop'

/** Giữ yên ngần này thì thẻ được nhấc lên. Nhanh hơn thì là vuốt để di chuyển sơ đồ. */
const HOLD_MS = 180
const SLIP = 8
/** Nhìn xa hơn mức này thì thẻ quá nhỏ để kéo cho đúng, nên một ngón chỉ di chuyển sơ đồ. */
export const MIN_DRAG_ZOOM = 0.45

interface Actions {
  start: () => void
  /** Đặt thẻ tới chỗ mới trong lúc kéo. Trống là trả về chỗ cũ. */
  place: (id: string, at: { x: number; y: number } | null) => void
  over: (item: Dropped) => void
  drop: (items: Dropped[]) => void
  cancel: () => void
  tooFar: () => void
}

/**
 * Kéo bằng ngón tay. React Flow chỉ có hai lựa chọn: chạm vào thẻ là kéo thẻ, hoặc thẻ đứng yên.
 * Điện thoại đầy thẻ thì cách đầu làm mất chỗ để vuốt, nên ở đây phải giữ một chút mới nhấc thẻ.
 */
export function useTouchDrag(root: RefObject<HTMLElement | null>, enabled: boolean, on: Actions) {
  const flow: Flow = useReactFlow<ChartNode>()
  const actions = useRef(on)
  actions.current = on

  useEffect(() => {
    const element = root.current
    if (!element || !enabled) return
    const fingers = new Set<number>()
    let hold: ReturnType<typeof setTimeout> | undefined
    let first = { x: 0, y: 0 }
    let at = first
    let drag: { id: string; grabX: number; grabY: number; moved: boolean } | undefined
    let stopPan = () => {}
    /** Lần chạm này đã nhấc thẻ, nên lúc thả ra không tính là bấm. */
    let held = false

    const spot = () => {
      const { x, y } = flow.screenToFlowPosition(at, { snapToGrid: false })
      return { x: x - (drag?.grabX ?? 0), y: y - (drag?.grabY ?? 0) }
    }
    const follow = () => {
      if (!drag) return
      drag.moved = true
      const next = spot()
      actions.current.place(drag.id, next)
      actions.current.over({ id: drag.id, ...next })
    }
    const lift = (id: string) => {
      const node = flow.getInternalNode(id)
      if (!node) return
      if (flow.getZoom() < MIN_DRAG_ZOOM) return actions.current.tooFar()
      const finger = flow.screenToFlowPosition(at, { snapToGrid: false })
      const { x, y } = node.internals.positionAbsolute
      drag = { id, grabX: finger.x - x, grabY: finger.y - y, moved: false }
      held = true
      navigator.vibrate?.(12)
      actions.current.start()
      actions.current.place(id, { x, y })
      stopPan = startEdgePan({ flow, root: element, point: () => at, moved: follow })
    }
    const end = (drops: boolean) => {
      clearTimeout(hold)
      stopPan()
      const last = drag
      if (!last) return
      const next = spot()
      drag = undefined
      if (drops && last.moved) actions.current.drop([{ id: last.id, ...next }])
      else {
        actions.current.cancel()
        actions.current.place(last.id, null)
      }
    }

    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return
      // Chạm mới mà vẫn còn ngón cũ trong sổ là do lần trước mất tín hiệu nhấc tay.
      if (event.isPrimary) {
        fingers.clear()
        held = false
      }
      fingers.add(event.pointerId)
      if (fingers.size > 1) return end(false)
      const target = event.target as Element
      const id = target.closest('[data-grip]')?.closest<HTMLElement>('.react-flow__node')
        ?.dataset.id
      if (!id || target.closest('.nodrag')) return
      first = { x: event.clientX, y: event.clientY }
      at = first
      clearTimeout(hold)
      hold = setTimeout(() => lift(id), HOLD_MS)
    }
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return
      at = { x: event.clientX, y: event.clientY }
      const slip = Math.hypot(at.x - first.x, at.y - first.y)
      if (!drag) {
        if (slip > SLIP) clearTimeout(hold)
      } else if (drag.moved || slip > SLIP / 2) follow()
    }
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return
      fingers.delete(event.pointerId)
      if (event.isPrimary) end(event.type === 'pointerup')
    }
    // Đang cầm thẻ thì React Flow không được nhận cử động này, nếu không nền sẽ trôi theo.
    const holdStill = (event: TouchEvent) => {
      if (!drag) return
      event.preventDefault()
      event.stopPropagation()
    }
    const noClick = (event: TouchEvent) => {
      if (held && event.cancelable) event.preventDefault()
    }
    const noMenu = (event: Event) => {
      if (fingers.size > 0) event.preventDefault()
    }

    const early = { capture: true }
    element.addEventListener('pointerdown', onDown, early)
    element.addEventListener('touchmove', holdStill, { capture: true, passive: false })
    element.addEventListener('touchend', noClick, { capture: true, passive: false })
    element.addEventListener('contextmenu', noMenu)
    window.addEventListener('pointermove', onMove, early)
    window.addEventListener('pointerup', onUp, early)
    window.addEventListener('pointercancel', onUp, early)
    return () => {
      end(false)
      element.removeEventListener('pointerdown', onDown, early)
      element.removeEventListener('touchmove', holdStill, early)
      element.removeEventListener('touchend', noClick, early)
      element.removeEventListener('contextmenu', noMenu)
      window.removeEventListener('pointermove', onMove, early)
      window.removeEventListener('pointerup', onUp, early)
      window.removeEventListener('pointercancel', onUp, early)
    }
  }, [root, enabled, flow])
}
