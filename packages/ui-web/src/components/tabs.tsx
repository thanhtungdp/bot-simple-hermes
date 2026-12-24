import { Tabs as Base } from '@base-ui/react/tabs'
import type { ReactNode } from 'react'

export interface TabItem<T extends string> {
  value: T
  label: string
  content: ReactNode
}

/** Hai ba mục ngang hàng trong một trang hay một bảng nổi. Chỉ mục đang mở mới được tải. */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: readonly TabItem<T>[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <Base.Root value={value} onValueChange={(next) => onChange(next as T)}>
      <Base.List
        aria-label={label}
        className="mb-4 flex gap-1 overflow-x-auto rounded-full bg-secondary p-1"
      >
        {items.map((item) => (
          <Base.Tab
            key={item.value}
            value={item.value}
            className="min-h-10 flex-1 cursor-pointer rounded-full px-4 font-semibold whitespace-nowrap text-muted max-[599px]:px-3 data-active:bg-surface data-active:text-accent"
          >
            {item.label}
          </Base.Tab>
        ))}
      </Base.List>
      {items.map((item) => (
        <Base.Panel key={item.value} value={item.value} className="outline-none">
          {item.content}
        </Base.Panel>
      ))}
    </Base.Root>
  )
}
