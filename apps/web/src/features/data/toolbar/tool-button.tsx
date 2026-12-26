import { cx, Icon, type IconName } from '@simple/ui-web'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Nút trên thanh công cụ của bảng, trên điện thoại chỉ còn icon. Có số nghĩa là đang có lọc, sắp xếp hoặc cột ẩn. */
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
        'flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold hover:bg-hover max-[599px]:relative max-[599px]:w-10 max-[599px]:justify-center max-[599px]:px-0',
        count > 0 && 'text-accent',
      )}
    >
      <span className="max-[599px]:hidden">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-[600px]:hidden">
        <Icon name={icon} size={22} />
      </span>
      <span className="max-[599px]:sr-only">{children}</span>
      {count > 0 && (
        <span className="tabular-nums max-[599px]:absolute max-[599px]:top-0 max-[599px]:right-0 max-[599px]:grid max-[599px]:h-4.5 max-[599px]:min-w-4.5 max-[599px]:place-items-center max-[599px]:rounded-full max-[599px]:bg-accent max-[599px]:px-1 max-[599px]:text-[11px] max-[599px]:text-on-accent">
          {count}
        </span>
      )}
    </button>
  )
}
