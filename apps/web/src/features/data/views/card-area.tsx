import { type HoldAction, useContextMenu } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../../app/locale'

/** Bấm chuột phải vào thẻ của Kanban, Thư viện hoặc Lịch thì mở thao tác của dòng đó. */
export function CardArea(props: {
  actionsOf: (recordId: string) => HoldAction[]
  children: ReactNode
}) {
  const { t } = useLocale()
  const { area, menu } = useContextMenu({
    moreLabel: t('common.more'),
    mouseOnly: true,
    build: (target) => {
      const card = target.closest<HTMLElement>('[data-record]')
      const id = card?.dataset.record
      return id ? { label: t('data.moreRow'), actions: props.actionsOf(id) } : undefined
    },
  })
  return (
    <div {...area} className="flex min-h-0 flex-1 flex-col">
      {props.children}
      {menu}
    </div>
  )
}
