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
  /** Cao gần hết màn hình, nội dung tự lo phần cuộn và lề. */
  full?: boolean
  /** Rộng như thường nhưng cao cố định, nội dung tự lo phần cuộn và lề. */
  tall?: boolean
  /** Nút đứng trước nút đóng. */
  actions?: ReactNode
}

/** Nổi giữa màn hình trên máy tính, trượt từ dưới lên trên điện thoại. */
export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  children,
  wide,
  full,
  tall,
  actions,
}: DialogProps) {
  return (
    <Base.Root
      open={open}
      onOpenChange={(next, { event }) => {
        // Phím Esc đã được một ô bên trong dùng, ví dụ để đóng bảng gọi tên.
        if (!next && !event.defaultPrevented) onClose()
      }}
    >
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-40 bg-overlay" />
        <Base.Popup
          className={cx(
            'fixed inset-x-0 bottom-0 z-40 flex max-h-[92dvh] animate-pop flex-col rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-pop outline-none min-[600px]:inset-0 min-[600px]:m-auto min-[600px]:rounded-3xl',
            full
              ? 'h-[92dvh] min-[600px]:h-[min(860px,92dvh)] min-[600px]:w-[min(1080px,calc(100%-48px))]'
              : tall
                ? 'h-[92dvh] min-[600px]:h-[min(720px,92dvh)]'
                : 'min-[600px]:h-fit',
            !full &&
              (wide
                ? 'min-[600px]:w-[min(720px,calc(100%-48px))]'
                : 'min-[600px]:w-[min(520px,calc(100%-48px))]'),
          )}
        >
          <div className="flex items-center gap-2 py-3 pr-3 pl-6">
            <Base.Title className={cx('min-w-0 flex-1 text-lg font-semibold', full && 'truncate')}>
              {title}
            </Base.Title>
            {actions}
            <IconButton icon="close" label={closeLabel} onClick={onClose} className="text-muted" />
          </div>
          {full || tall ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-3xl">
              {children}
            </div>
          ) : (
            <div className="min-h-0 overflow-y-auto px-6 pt-1 pb-6">{children}</div>
          )}
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  )
}
