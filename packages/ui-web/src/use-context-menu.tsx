import { type MouseEvent, type PointerEvent, type ReactNode, useRef, useState } from 'react'
import { type HoldAction, HoldMenu, type MenuAnchor } from './components/hold-menu'
import { useHold } from './use-hold'

export interface ContextItems {
  label: string
  actions: HoldAction[]
}

/** Trong ô nhập thì để trình duyệt mở bảng cắt dán của nó. */
const isTyping = (target: EventTarget | null) =>
  target instanceof Element && target.closest('input, textarea, [contenteditable=true]') !== null

/**
 * Bảng thao tác mở khi bấm chuột phải hoặc giữ tay. Gắn `area` vào một khung chứa nhiều thứ, rồi
 * `build` cho biết thứ nằm dưới con trỏ có những thao tác nào. Không có thì không mở gì.
 */
export function useContextMenu(props: {
  moreLabel: string
  build: (target: Element) => ContextItems | undefined
  /** Thẻ kéo được thì giữ tay là để kéo. */
  mouseOnly?: boolean
}) {
  const { moreLabel, build, mouseOnly } = props
  const [shown, setShown] = useState<ContextItems & { anchor: MenuAnchor }>()
  const last = useRef<{ target: Element; x: number; y: number }>(undefined)

  const openAt = (anchor: MenuAnchor, items: ContextItems | undefined) =>
    setShown(items && items.actions.length > 0 ? { ...items, anchor } : undefined)
  const hold = useHold({
    onHold: () => {
      if (!last.current) return
      const { target, x, y } = last.current
      openAt({ getBoundingClientRect: () => new DOMRect(x, y, 0, 0) }, build(target))
    },
  })
  const remember = (event: MouseEvent) => {
    last.current = { target: event.target as Element, x: event.clientX, y: event.clientY }
  }
  const area = {
    ...hold,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (isTyping(event.target) || (mouseOnly && event.pointerType !== 'mouse')) return
      remember(event)
      hold.onPointerDown(event)
    },
    onContextMenu(event: MouseEvent<HTMLElement>) {
      if (isTyping(event.target)) return
      remember(event)
      hold.onContextMenu(event)
    },
  }
  const close = () => setShown(undefined)
  const menu: ReactNode = shown && (
    <HoldMenu
      label={shown.label}
      anchor={shown.anchor}
      moreLabel={moreLabel}
      onClose={close}
      actions={shown.actions.map((action) => ({
        ...action,
        onClick: () => {
          close()
          action.onClick()
        },
      }))}
    />
  )
  return { area, menu, openAt }
}
