import { cellText, GANTT_LEVELS, type GanttScale, ganttFields } from '@simple/chat-core'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../../../app/locale'
import { useNameOf } from '../../use-data'
import type { ViewProps } from '../view-props'
import { GanttChart } from './gantt-chart'

/** Nhớ mức xem của từng cách xem ngay trên máy này. */
function useScale(viewId: string) {
  const key = `simple.gantt.${viewId}`
  const [scale, setScale] = useState<GanttScale>(() => {
    const saved = localStorage.getItem(key)
    return GANTT_LEVELS.find((level) => level === saved) ?? 'week'
  })
  const keep = (next: GanttScale) => {
    localStorage.setItem(key, next)
    setScale(next)
  }
  return [scale, keep] as const
}

export function Gantt(props: ViewProps) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const navigate = useNavigate()
  const { table, config, rows, editable, openedId, pathOf, onAdd, viewId } = props
  const by = useMemo(() => ganttFields(table.fields, config), [table.fields, config])
  const [scale, setScale] = useScale(viewId)
  const [primary] = table.fields
  if (!by) return <p className="px-5 py-10 text-center text-muted">{t('data.needs.gantt')}</p>
  return (
    <GanttChart
      key={by.start.id + (by.end?.id ?? '')}
      rows={rows}
      by={by}
      head={primary?.name ?? ''}
      titleOf={({ fields }) =>
        primary ? cellText(primary, fields[primary.id], nameOf, locale) : ''
      }
      editable={editable}
      openedId={openedId}
      scale={scale}
      onScale={setScale}
      onOpen={(id) => navigate(pathOf(id))}
      onAdd={onAdd}
    />
  )
}
