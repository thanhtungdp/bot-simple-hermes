import { cx, IconButton } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../../app/locale'
import { useColumns } from '../../../lib/use-media'

/** Cột bên phải. Màn hình hẹp, hoặc có `over`, thì nó phủ lên bảng. */
export function Panel(props: {
  title: string
  over?: boolean
  /** Nút đứng trước nút đóng. */
  actions?: ReactNode
  /** Nội dung tự lo phần cuộn và lề. */
  bare?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useLocale()
  const wide = useColumns() === 3 && !props.over
  return (
    <aside
      aria-label={props.title}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) props.onClose()
      }}
      className={cx(
        'flex flex-col bg-surface',
        wide
          ? 'divider-l w-100 shrink-0'
          : 'absolute inset-y-0 right-0 z-30 w-full shadow-pop sm:max-w-100',
      )}
    >
      <header className="flex items-center gap-2 py-3 pr-3 pl-5">
        <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{props.title}</h2>
        {props.actions}
        <IconButton
          icon="close"
          label={t('common.close')}
          onClick={props.onClose}
          className="text-muted"
        />
      </header>
      {props.bare ? (
        props.children
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-1 pb-8">
          {props.children}
        </div>
      )}
    </aside>
  )
}
