import { dragged, type GanttBar, type GanttGrip } from '@simple/chat-core'
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'

/** Ngón tay giữ yên chừng này thì mới nhấc thanh lên, để vuốt vẫn là cuộn. */
const HOLD_MS = 220
const SLOP = 6
/** Kéo tới sát mép thì khung tự cuộn theo. */
const EDGE = 48
const EDGE_STEP = 12

export interface Dragging {
  id: string
  bar: GanttBar
}
interface Start {
  id: string
  /** Trống là đang vẽ một thanh mới. */
  bar: GanttBar | undefined
  grip: GanttGrip
  /** Ngày dưới con trỏ lúc bắt đầu, dùng khi vẽ thanh mới. */
  day: number
}

/** Kéo, kéo dài hoặc vẽ một thanh. Trong lúc kéo chỉ đổi hình trên màn hình, thả ra mới ghi. */
export function useBarDrag(props: {
  scroller: RefObject<HTMLDivElement | null>
  perDay: number
  onDrop: (id: string, before: GanttBar | undefined, next: GanttBar) => void
}) {
  const latest = useRef(props)
  latest.current = props
  const [dragging, setDragging] = useState<Dragging>()
  const stop = useRef<(() => void) | undefined>(undefined)
  /** Vừa kéo xong thì cú bấm đi kèm không được mở dòng. */
  const justDragged = useRef(false)
  useEffect(() => () => stop.current?.(), [])

  const begin = (event: PointerEvent<HTMLElement>, start: Start) => {
    if (event.button !== 0 || stop.current) return
    justDragged.current = false
    const box = latest.current.scroller.current
    if (!box) return
    const touch = event.pointerType === 'touch'
    const { pointerId, clientX, clientY } = event
    const from = clientX + box.scrollLeft
    let at = clientX
    let active = false
    let frame = 0
    let now = start.bar ?? { from: start.day, to: start.day }

    const update = () => {
      const { perDay } = latest.current
      const steps = Math.round((at + box.scrollLeft - from) / perDay)
      if (start.bar) now = dragged(start.bar, start.grip, steps)
      else {
        const other = start.day + steps
        now = { from: Math.min(start.day, other), to: Math.max(start.day, other) }
      }
      setDragging((old) =>
        old?.id === start.id && old.bar.from === now.from && old.bar.to === now.to
          ? old
          : { id: start.id, bar: now },
      )
    }
    const roll = () => {
      const { left, right } = box.getBoundingClientRect()
      const way = at > right - EDGE ? 1 : at < left + EDGE + latest.current.perDay ? -1 : 0
      if (way) {
        box.scrollLeft += way * EDGE_STEP
        update()
      }
      frame = requestAnimationFrame(roll)
    }
    const lift = () => {
      active = true
      if (touch) navigator.vibrate?.(8)
      update()
      frame = requestAnimationFrame(roll)
    }
    const timer = touch ? setTimeout(lift, HOLD_MS) : undefined

    const onMove = (move: globalThis.PointerEvent) => {
      if (move.pointerId !== pointerId) return
      at = move.clientX
      const far = Math.hypot(move.clientX - clientX, move.clientY - clientY) > SLOP
      if (active) update()
      else if (far && touch) end(false)
      else if (far) lift()
    }
    const onUp = (up: globalThis.PointerEvent) => up.pointerId === pointerId && end(true)
    const onCancel = (gone: globalThis.PointerEvent) => gone.pointerId === pointerId && end(false)
    const onKey = (key: globalThis.KeyboardEvent) => key.key === 'Escape' && end(false)
    // Đang kéo thanh bằng ngón tay thì trang không được cuộn theo.
    const hold = (move: TouchEvent) => active && move.preventDefault()
    const end = (keep: boolean) => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onCancel)
      removeEventListener('keydown', onKey)
      box.removeEventListener('touchmove', hold)
      stop.current = undefined
      if (!active) return
      justDragged.current = true
      setTimeout(() => {
        justDragged.current = false
      }, 50)
      setDragging(undefined)
      const { bar } = start
      if (keep && (!bar || bar.from !== now.from || bar.to !== now.to)) {
        latest.current.onDrop(start.id, bar, now)
      }
    }
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', onUp)
    addEventListener('pointercancel', onCancel)
    addEventListener('keydown', onKey)
    box.addEventListener('touchmove', hold, { passive: false })
    stop.current = () => end(false)
  }
  return { dragging, begin, wasDragged: () => justDragged.current }
}
