import { type IconName, iconShape, iconStroke } from '@simple/brand'

export function Icon({
  name,
  size = 22,
  solid,
}: {
  name: IconName
  size?: number
  /** Tô kín, dùng cho mục đang mở. */
  solid?: boolean
}) {
  const { line, fill } = iconShape(name, solid)
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      {line && (
        <path
          d={line}
          stroke="currentColor"
          strokeWidth={iconStroke(size)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {fill && <path d={fill} fill="currentColor" fillRule="evenodd" />}
    </svg>
  )
}
export type { IconName } from '@simple/brand'
