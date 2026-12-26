import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const WAIT_MS = 350
/** Vừa xem một tooltip xong thì cái kế bên hiện ngay, để lướt qua cả hàng nút. */
const WARM_MS = 400
const GAP = 8
const EDGE = 8
const HOSTS =
  '[title], button[aria-label], a[aria-label], [role="button"][aria-label], [role="tab"][aria-label]'

function visibleText(element: Element): string {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let text = ''
  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement?.closest('.sr-only')) text += walker.currentNode.nodeValue
  }
  return text.trim()
}

/** Nút đã có chữ thì thôi. Con số đếm hay hai chữ cái của ảnh đại diện chưa nói được nút làm gì. */
export function hintOf(element: Element): string | undefined {
  const label = element.getAttribute('aria-label') ?? ''
  const text = visibleText(element)
  if (label && !/[^\d+]{3,}/.test(text)) return label
  const title = element.getAttribute('title') ?? ''
  const cut = element.scrollWidth > element.clientWidth
  return title && (title !== text || cut) ? title : undefined
}

interface Shown {
  text: string
  box: DOMRect
}

/**
 * Tên của mọi nút chỉ có icon, đặt một lần cho cả ứng dụng. Nút nào có `aria-label` là tự có
 * tooltip nên không ai quên được. Tooltip mặc định của trình duyệt hiện quá chậm nên bị thay.
 */
export function TooltipLayer() {
  const [shown, setShown] = useState<Shown>()
  const bubble = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current: Element | undefined
    let native: string | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let closedAt = 0
    let visible = false

    const close = () => {
      clearTimeout(timer)
      if (current && native !== null && !current.hasAttribute('title')) {
        current.setAttribute('title', native)
      }
      if (visible) closedAt = Date.now()
      visible = false
      native = null
      current = undefined
      setShown(undefined)
    }
    const open = (element: Element, wait: number) => {
      if (element === current) return
      close()
      const text = hintOf(element)
      native = element.getAttribute('title')
      current = element
      element.removeAttribute('title')
      if (!text) return
      timer = setTimeout(() => {
        if (!element.isConnected) return
        visible = true
        setShown({ text, box: element.getBoundingClientRect() })
      }, wait)
    }
    const onOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const element = (event.target as Element | null)?.closest?.(HOSTS)
      // Bên trong nút đang xem có thể còn icon mang `title` riêng, vẫn là một nút.
      if (element) open(element, Date.now() - closedAt < WARM_MS ? 0 : WAIT_MS)
      else if (current && !current.contains(event.target as Node)) close()
    }
    const onFocus = (event: FocusEvent) => {
      const element = event.target as Element
      if (element.matches?.(HOSTS) && element.matches(':focus-visible')) open(element, WAIT_MS)
    }
    // Bấm rồi thì không che menu vừa mở. Vẫn giữ nút hiện tại để tooltip không bật lại ngay.
    const hush = () => {
      clearTimeout(timer)
      visible = false
      setShown(undefined)
    }
    const listen = { capture: true, passive: true }
    document.addEventListener('pointerover', onOver, listen)
    document.addEventListener('pointerdown', hush, listen)
    document.addEventListener('keydown', hush, listen)
    document.addEventListener('scroll', hush, listen)
    document.addEventListener('focusin', onFocus, listen)
    document.addEventListener('focusout', close, listen)
    document.documentElement.addEventListener('pointerleave', close)
    return () => {
      close()
      document.removeEventListener('pointerover', onOver, listen)
      document.removeEventListener('pointerdown', hush, listen)
      document.removeEventListener('keydown', hush, listen)
      document.removeEventListener('scroll', hush, listen)
      document.removeEventListener('focusin', onFocus, listen)
      document.removeEventListener('focusout', close, listen)
      document.documentElement.removeEventListener('pointerleave', close)
    }
  }, [])

  useLayoutEffect(() => {
    const element = bubble.current
    if (!element || !shown) return
    const { box } = shown
    const { offsetWidth: width, offsetHeight: height } = element
    const left = box.left + box.width / 2 - width / 2
    const below = box.bottom + GAP
    const top = below + height > innerHeight - EDGE ? box.top - GAP - height : below
    element.style.left = `${Math.max(EDGE, Math.min(left, innerWidth - width - EDGE))}px`
    element.style.top = `${Math.max(EDGE, top)}px`
  }, [shown])

  if (!shown) return null
  return (
    <div
      ref={bubble}
      aria-hidden
      data-tooltip
      className="pointer-events-none fixed z-[70] max-w-72 rounded-lg bg-ink px-2.5 py-1.5 text-[13px] font-medium text-surface shadow-pop"
    >
      {shown.text}
    </div>
  )
}
