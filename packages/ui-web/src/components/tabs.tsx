import { Tabs as Base } from '@base-ui/react/tabs'
import type { ReactNode } from 'react'
import { cx } from '../cx'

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
  fill,
}: {
  label: string
  items: readonly TabItem<T>[]
  value: T
  onChange: (value: T) => void
  /** Cao hết khung chứa, từng mục tự lo phần cuộn và lề. */
  fill?: boolean
}) {
  return (
    <Base.Root
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}
    >
      <Base.List
        aria-label={label}
        className={cx(
          'flex shrink-0 gap-1 overflow-x-auto rounded-full bg-secondary p-1',
          fill ? 'mx-4 mb-3' : 'mb-4',
        )}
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
        <Base.Panel
          key={item.value}
          value={item.value}
          className={cx('outline-none', fill && 'flex min-h-0 flex-1 flex-col')}
        >
          {item.content}
        </Base.Panel>
      ))}
    </Base.Root>
  )
}
