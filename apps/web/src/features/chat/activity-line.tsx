import type { ReactNode } from 'react'

export function Dots() {
  return (
    <span aria-hidden="true" className="ml-1.5 inline-flex shrink-0 gap-0.5">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="size-1.5 animate-dot rounded-full bg-accent"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  )
}

/** Dòng phụ dưới tên: có người đang trả lời thì hiện họ, không thì hiện nội dung thường. */
export function ActivityLine({
  activity,
  children,
}: {
  activity: string | null
  children: ReactNode
}) {
  if (!activity) return <p className="truncate text-[13px] text-muted">{children}</p>
  return (
    <p role="status" className="flex items-center text-[13px] font-semibold text-accent">
      <span className="truncate">{activity}</span>
      <Dots />
    </p>
  )
}
