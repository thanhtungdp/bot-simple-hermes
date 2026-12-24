import { cx } from '@simple/ui-web'
import type { ReactNode } from 'react'

export function Card({
  title,
  action,
  lead = false,
  children,
}: {
  title: string
  action?: ReactNode
  /** Tên trùng tên trang, nên trên điện thoại không nhắc lại dưới thanh tiêu đề. */
  lead?: boolean
  children: ReactNode
}) {
  return (
    <section className="rounded-[28px] bg-card p-5 sm:p-6">
      <div
        className={cx(
          'mb-4 flex min-h-11 flex-wrap items-center justify-between gap-2',
          lead && 'max-[599px]:sr-only',
        )}
      >
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
