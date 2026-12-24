import { Dialog as Base } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'
import { cx } from '../cx'
import { IconButton } from './button'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  closeLabel: string
  children: ReactNode
  /** Rộng hơn, cho nội dung có nhiều cột. */
  wide?: boolean
}

/** Nổi giữa màn hình trên máy tính, trượt từ dưới lên trên điện thoại. */
export function Dialog({ open, onClose, title, closeLabel, children, wide }: DialogProps) {
  return (
    <Base.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-40 bg-overlay" />
        <Base.Popup
          className={cx(
            'fixed inset-x-0 bottom-0 z-40 flex max-h-[92dvh] animate-pop flex-col rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-pop outline-none min-[600px]:inset-0 min-[600px]:m-auto min-[600px]:h-fit min-[600px]:rounded-3xl',
            wide
              ? 'min-[600px]:w-[min(720px,calc(100%-48px))]'
              : 'min-[600px]:w-[min(520px,calc(100%-48px))]',
          )}
        >
          <div className="flex items-center gap-2 py-3 pr-3 pl-6">
            <Base.Title className="min-w-0 flex-1 text-lg font-semibold">{title}</Base.Title>
            <IconButton icon="close" label={closeLabel} onClick={onClose} className="text-muted" />
          </div>
          <div className="min-h-0 overflow-y-auto px-6 pt-1 pb-6">{children}</div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  )
}
