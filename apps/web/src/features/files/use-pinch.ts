import { type RefObject, useEffect, useRef } from 'react'

export interface PinchHandlers {
  /** Phóng thêm `factor` lần quanh một điểm trên màn hình. */
  onZoom: (factor: number, x: number, y: number) => void
  /** Hai ngón tay cùng di chuyển. */
  onMove: (dx: number, dy: number) => void
}

/** Chuột có bánh xe báo bước rất lớn, trackpad báo từng chút một. */
const MAX_STEP = 25
const SPEED = 0.011

interface SafariGesture extends UIEvent {
  scale: number
  clientX: number
  clientY: number
}

const middle = ([a, b]: [Touch, Touch]) => ({
  x: (a.clientX + b.clientX) / 2,
  y: (a.clientY + b.clientY) / 2,
  spread: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
})
const pairOf = ({ touches: [a, b] }: TouchEvent): [Touch, Touch] | null => (a && b ? [a, b] : null)

/**
 * Chụm hai ngón trên trackpad và màn hình cảm ứng, hoặc Ctrl kèm bánh xe chuột. Chrome và Firefox
 * báo cú chụm trackpad bằng `wheel` có `ctrlKey`, còn Safari trên máy Mac có sự kiện riêng.
 */
export function usePinch(target: RefObject<HTMLElement | null>, handlers: PinchHandlers) {
  const latest = useRef(handlers)
  latest.current = handlers
  useEffect(() => {
    const element = target.current
    if (!element) return
    const stop = new AbortController()
    const options = { passive: false, signal: stop.signal }

    element.addEventListener(
      'wheel',
      (event) => {
        if (!event.ctrlKey && !event.metaKey) return
        event.preventDefault()
        const step = Math.max(-MAX_STEP, Math.min(MAX_STEP, event.deltaY))
        latest.current.onZoom(Math.exp(-step * SPEED), event.clientX, event.clientY)
      },
      options,
    )

    let scale = 1
    const onGesture = (event: Event) => {
      event.preventDefault()
      const gesture = event as SafariGesture
      if (event.type === 'gesturechange') {
        latest.current.onZoom(gesture.scale / scale, gesture.clientX, gesture.clientY)
      }
      scale = event.type === 'gesturestart' ? 1 : gesture.scale
    }
    // Safari trên điện thoại cũng có sự kiện này, nhưng ở đó đã đọc trực tiếp hai ngón tay.
    if (!('ontouchstart' in window)) {
      for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
        element.addEventListener(type, onGesture, options)
      }
    }

    let before: ReturnType<typeof middle> | undefined
    element.addEventListener(
      'touchmove',
      (event) => {
        const pair = pairOf(event)
        if (!pair) return
        event.preventDefault()
        const now = middle(pair)
        if (before && before.spread > 0) {
          latest.current.onMove(now.x - before.x, now.y - before.y)
          latest.current.onZoom(now.spread / before.spread, now.x, now.y)
        }
        before = now
      },
      options,
    )
    const forget = () => {
      before = undefined
    }
    element.addEventListener('touchstart', forget, { passive: true, signal: stop.signal })
    element.addEventListener('touchend', forget, { passive: true, signal: stop.signal })
    return () => stop.abort()
  }, [target])
}
