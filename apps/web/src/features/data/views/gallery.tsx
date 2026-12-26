import { Icon } from '@simple/ui-web'
import { useEffect, useMemo, useRef, useState } from 'react'
import { VList, type VListHandle } from 'virtua'
import { useStore } from 'zustand'
import { useLocale } from '../../../app/locale'
import { RecordCard } from './record-card'
import { useGrowing } from './use-growing'
import { cardFields, type ViewProps } from './view-props'

const CARD = 260
const GAP = 12

/** Mỗi dòng là một thẻ, xếp nhiều cột tùy bề rộng. */
export function Gallery(props: ViewProps) {
  const { t } = useLocale()
  const { table, rows, config, openedId, pathOf, editable, onAdd } = props
  const { count, round } = useStore(rows.store)
  const frame = useRef<HTMLDivElement>(null)
  const list = useRef<VListHandle>(null)
  const [cols, setCols] = useState(1)
  useEffect(() => {
    if (!frame.current) return
    const watcher = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? CARD
      setCols(Math.max(1, Math.floor((width - 40 + GAP) / (CARD + GAP))))
    })
    watcher.observe(frame.current)
    return () => watcher.disconnect()
  }, [])
  useEffect(() => {
    list.current?.scrollTo(0)
  }, [round])

  const lines = Math.ceil((count ?? 0) / cols)
  const { shown, onScroll } = useGrowing(list, lines, (from, to) =>
    rows.show(from * cols, (to + 3) * cols),
  )
  const fields = useMemo(() => cardFields(table, config), [table, config])
  return (
    <div ref={frame} className="flex min-h-0 flex-1 flex-col border-t border-line">
      <VList ref={list} onScroll={onScroll} className="min-h-0 flex-1">
        {Array.from({ length: shown }, (_, line) => (
          <div
            key={line}
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            className="grid gap-3 px-5 pt-3"
          >
            {Array.from({ length: Math.min(cols, (count ?? 0) - line * cols) }, (_, at) => {
              const index = line * cols + at
              const record = rows.rowAt(index)
              return record ? (
                <RecordCard
                  key={record.id}
                  table={table}
                  record={record}
                  fields={fields}
                  to={pathOf(record.id)}
                  opened={record.id === openedId}
                  className="min-h-36"
                />
              ) : (
                <div key={index} className="h-36 rounded-2xl bg-secondary" />
              )
            })}
          </div>
        ))}
        {editable && count !== null && shown === lines && (
          <button
            type="button"
            onClick={() => onAdd()}
            className="m-5 flex h-11 items-center gap-2 text-muted hover:text-ink"
          >
            <Icon name="plus" size={18} />
            {t('data.addRow')}
          </button>
        )}
      </VList>
    </div>
  )
}
