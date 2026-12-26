import { cx, Icon, type IconName } from '@simple/ui-web'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Nút trên thanh công cụ của bảng. Có số nghĩa là đang có lọc, sắp xếp hoặc cột ẩn. */
export function ToolButton({
  icon,
  count = 0,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName
  count?: number
  children: ReactNode
}) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold hover:bg-hover',
        count > 0 && 'text-accent',
      )}
    >
      <Icon name={icon} size={18} />
      {children}
      {count > 0 && <span className="tabular-nums">{count}</span>}
    </button>
  )
}
