import { Popover as Base } from '@base-ui/react/popover'
import type { ReactElement, ReactNode } from 'react'

/** Bảng nhỏ mở ra cạnh một nút, tự tránh mép màn hình. */
export function Popover(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  trigger: ReactElement
  children: ReactNode
}) {
  return (
    <Base.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Base.Trigger render={props.trigger} />
      <Base.Portal>
        <Base.Positioner side="top" sideOffset={4} collisionPadding={8} className="z-50">
          <Base.Popup
            aria-label={props.label}
            className="animate-pop rounded-[26px] border border-line bg-surface p-1 shadow-pop outline-none"
          >
            {props.children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
