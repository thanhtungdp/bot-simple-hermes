import { Popover } from '@base-ui/react/popover'
import { type ReactElement, type ReactNode, useState } from 'react'
import { cx } from '../cx'
import { Button } from './button'

const FRAME =
  'max-h-(--available-height) max-w-[calc(100vw-24px)] animate-pop rounded-[18px] border border-line bg-surface shadow-pop outline-none'
const BOX = `${FRAME} overflow-y-auto p-1.5`

interface PopupProps {
  label: string
  anchor: Element | null
  onClose: () => void
  className?: string
  children: ReactNode
}

/** Bảng nhỏ mở cạnh một thứ trên màn hình, ví dụ một ô của bảng dữ liệu. */
export function Popup({ label, anchor, onClose, className, children }: PopupProps) {
  return (
    <Popover.Root open onOpenChange={(open) => !open && onClose()}>
      <Popover.Portal>
        <Popover.Positioner anchor={anchor} align="start" sideOffset={4} className="z-50">
          <Popover.Popup aria-label={label} finalFocus={false} className={cx(BOX, className)}>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** Nút bấm vào thì mở một bảng nhỏ ngay bên dưới. */
export function PopupButton(props: {
  label: string
  trigger: ReactElement
  align?: 'start' | 'end'
  className?: string
  /** Bảng chỉnh có hiệu lực ngay: chữ trên nút đóng ở chân bảng, nút luôn hiện khi phần trên cuộn. */
  doneLabel?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const { doneLabel } = props
  const content = props.children(() => setOpen(false))
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger render={props.trigger} />
      <Popover.Portal>
        <Popover.Positioner align={props.align ?? 'start'} sideOffset={6} className="z-40">
          <Popover.Popup
            aria-label={props.label}
            className={cx(doneLabel ? `${FRAME} flex flex-col` : BOX, props.className)}
          >
            {doneLabel ? (
              <>
                <div className="min-h-0 overflow-y-auto p-4">{content}</div>
                <div className="flex shrink-0 justify-end border-t border-line px-4 py-3">
                  <Button onClick={() => setOpen(false)}>{doneLabel}</Button>
                </div>
              </>
            ) : (
              content
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** Một dòng bấm được trong bảng nhỏ. */
export function PopupItem(props: {
  onClick: () => void
  danger?: boolean
  leading?: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cx(
        'flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left hover:bg-hover',
        props.danger && 'text-danger',
      )}
    >
      {props.leading}
      <span className="min-w-0 flex-1 truncate">{props.children}</span>
    </button>
  )
}
