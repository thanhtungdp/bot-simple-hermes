import { type MouseEvent, type PointerEvent, type RefObject, useEffect, useRef } from 'react'

const HOLD_MS = 380
/** Ngón tay xê dịch quá mức này thì không còn là giữ yên. */
const SLOP = 10
const SWIPE_AT = 52
const SWIPE_MAX = 76
/** Vuốt từ mép màn hình là lệnh quay lại của điện thoại. */
const EDGE = 24

interface Options {
  onHold: () => void
  /** Vuốt ngang. Bỏ trống thì không bắt cử chỉ này. */
  onSwipe?: (() => void) | undefined
  /** Phần trượt theo ngón tay. */
  sliding?: RefObject<HTMLElement | null>
}

type Phase = 'idle' | 'pressed' | 'swiping'

const buzz = () => navigator.vibrate?.(12)

/** Bảng, đoạn mã cuộn ngang được và thanh kéo của tin thoại thì để nguyên cho chúng. */
function slidesItself(target: EventTarget | null, root: Element): boolean {
  for (let el = target as Element | null; el && el !== root; el = el.parentElement) {
    if (el.matches('input, [role=slider]')) return true
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') {
      return getComputedStyle(el).overflowX !== 'hidden'
    }
  }
  return false
}

/** Nhấc tay sau khi giữ hoặc vuốt vẫn sinh ra một cú bấm, phải bỏ đi để không mở nhầm link hay ảnh. */
function swallowNextClick() {
  const stop = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  const release = () => {
    setTimeout(() => window.removeEventListener('click', stop, true), 60)
    window.removeEventListener('pointerup', release, true)
    window.removeEventListener('pointercancel', release, true)
  }
  window.addEventListener('click', stop, true)
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
}

/** Giữ tay hoặc bấm chuột phải để mở bảng, vuốt ngang để trả lời. */
export function useHold({ onHold, onSwipe, sliding }: Options) {
  const phase = useRef<Phase>('idle')
  const start = useRef({ x: 0, y: 0, canSwipe: false })
  const offset = useRef(0)
  /** Lúc nhấn chuột đã bôi đen sẵn chữ trong tin này. */
  const selected = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const slide = (x: number) => {
    offset.current = x
    const style = sliding?.current?.style
    if (!style) return
    style.transition = x === 0 ? 'transform 0.18s ease-out' : 'none'
    style.transform = x === 0 ? '' : `translateX(${x}px)`
    style.setProperty('--swipe', String(Math.min(1, Math.abs(x) / SWIPE_AT)))
  }
  const reset = () => {
    clearTimeout(timer.current)
    phase.current = 'idle'
    if (offset.current !== 0) slide(0)
  }
  const hold = () => {
    reset()
    onHold()
  }

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.pointerType === 'mouse') {
        const selection = getSelection()
        selected.current =
          selection?.isCollapsed === false && selection.containsNode(event.currentTarget, true)
        return reset()
      }
      if (!event.isPrimary) return reset()
      const { clientX: x, clientY: y } = event
      const canSwipe =
        Boolean(onSwipe) &&
        x > EDGE &&
        x < innerWidth - EDGE &&
        !slidesItself(event.target, event.currentTarget)
      start.current = { x, y, canSwipe }
      phase.current = 'pressed'
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        buzz()
        swallowNextClick()
        hold()
      }, HOLD_MS)
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (phase.current === 'idle') return
      const dx = event.clientX - start.current.x
      const dy = event.clientY - start.current.y
      if (phase.current === 'pressed') {
        if (Math.hypot(dx, dy) < SLOP) return
        clearTimeout(timer.current)
        if (!start.current.canSwipe || Math.abs(dx) < Math.abs(dy) * 1.5) return reset()
        phase.current = 'swiping'
        swallowNextClick()
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      const before = Math.abs(offset.current)
      const reach = Math.min(SWIPE_MAX, Math.abs(dx))
      slide(Math.sign(dx) * reach)
      if (before < SWIPE_AT && reach >= SWIPE_AT) buzz()
    },
    onPointerUp() {
      const done = phase.current === 'swiping' && Math.abs(offset.current) >= SWIPE_AT
      reset()
      if (done) onSwipe?.()
    },
    onPointerCancel: reset,
    onContextMenu(event: MouseEvent<HTMLElement>) {
      const { pointerType } = event.nativeEvent as globalThis.PointerEvent
      const byTouch = pointerType === 'touch' || pointerType === 'pen'
      // Tự bôi đen chữ rồi bấm thì để trình duyệt mở bảng của nó. Máy Mac tự bôi đen từ nằm dưới
      // con trỏ ngay khi bấm chuột phải, nên phải xem lúc chưa bấm.
      if (!byTouch && selected.current) return
      event.preventDefault()
      if (!byTouch) getSelection()?.removeAllRanges()
      // Android cũng báo ở đây khi giữ tay, nhưng phần hẹn giờ ở trên đã lo rồi.
      if (!byTouch) hold()
    },
  }
}
