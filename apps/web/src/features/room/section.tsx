import { Icon, type IconName } from '@simple/ui-web'
import { type ReactNode, useId, useState } from 'react'

/** Một phần gấp mở được trong bảng thông tin. Nội dung chỉ tải khi mở. */
export function Section(props: {
  title: string
  icon: IconName
  count?: number
  startOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(props.startOpen ?? false)
  const id = useId()
  return (
    <section className="border-t border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-h-13 w-full items-center gap-3 rounded-2xl px-2 text-left font-semibold hover:bg-hover"
        >
          <span className="text-muted">
            <Icon name={props.icon} size={20} />
          </span>
          <span className="flex-1">{props.title}</span>
          {Boolean(props.count) && <span className="text-sm text-muted">{props.count}</span>}
          <span className="text-muted">
            <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} />
          </span>
        </button>
      </h3>
      <div id={id} hidden={!open} className="px-2 pt-1 pb-4">
        {open && props.children}
      </div>
    </section>
  )
}
