import { cx, Icon, type IconName } from '@simple/ui-web'
import type { ButtonHTMLAttributes } from 'react'
import { useIsTight } from './tight'

/** Nút trên thanh công cụ của bảng, khung hẹp thì chỉ còn icon. Có số nghĩa là đang có lọc, sắp xếp hoặc cột ẩn. */
export function ToolButton({
  icon,
  count = 0,
  label,
  bare = false,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName
  count?: number
  label: string
  /** Luôn chỉ có icon. */
  bare?: boolean
}) {
  const alone = useIsTight() || bare
  return (
    <button
      type="button"
      title={alone ? label : undefined}
      {...rest}
      className={cx(
        'flex h-10 shrink-0 items-center rounded-full font-semibold text-[14px] hover:bg-hover',
        alone ? 'relative w-10 justify-center' : 'gap-1.5 px-3',
        count > 0 && 'text-accent',
      )}
    >
      <Icon name={icon} size={alone ? 22 : 18} />
      <span className={cx(alone && 'sr-only')}>{label}</span>
      {count > 0 && (
        <span
          className={cx(
            'tabular-nums',
            alone &&
              'absolute top-0 right-0 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent px-1 text-[11px] text-on-accent',
          )}
        >
          {count}
        </span>
      )}
    </button>
  )
}
