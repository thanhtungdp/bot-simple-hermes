import type { RowsQuery, TableRows } from '@simple/chat-core'
import type { Condition, TableRecord } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { cx, IconButton } from '@simple/ui-web'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { VList, type VListHandle } from 'virtua'
import { useStore } from 'zustand'
import { useLocale } from '../../../app/locale'
import { useRows } from '../use-rows'
import { RecordCard } from './record-card'
import { useGrowing } from './use-growing'
import { cardFields, isRecordDrag, readDrop, startDrag, type ViewProps } from './view-props'

/** Tổng tiền chỉ để ước lượng nhanh: 60 triệu, 7,5 tỷ. */
const COMPACT = {
  notation: 'compact',
  compactDisplay: 'long',
  maximumFractionDigits: 1,
} as const

export interface LaneInfo {
  /** Mã lựa chọn hoặc mã người. Trống là các dòng chưa chọn. */
  value: string | null
  name: string
  head: ReactNode
}

/** Thẻ vừa thả sang cột khác, hiện ở chỗ mới trước khi máy chủ trả lời. */
export interface Move {
  record: TableRecord
  from: string
  to: string
}
export const laneKey = (value: string | null) => value ?? ''

interface LaneProps extends ViewProps {
  lane: LaneInfo
  by: string
  moves: readonly Move[]
  onMove: (move: Move) => void
  /** Báo mỗi lần cột có dữ liệu mới, để nơi giữ `moves` biết khi nào thẻ đã nằm đúng chỗ. */
  onRows: (key: string, rows: TableRows) => void
}

function Cards(props: LaneProps) {
  const { t, locale } = useLocale()
  const { table, config, query, lane, by, moves, editable, openedId, pathOf, onRows } = props
  const key = laneKey(lane.value)
  const mine = useMemo<RowsQuery>(() => {
    const only: Condition =
      lane.value === null ? { field: by, op: 'empty' } : { field: by, op: 'is', value: lane.value }
    return { ...query, also: [only] }
  }, [query, by, lane.value])
  const rows = useRows(table, mine)
  const { count, version, sums } = useStore(rows.store)
  useEffect(() => onRows(key, rows), [onRows, key, rows, version, count])

  const list = useRef<VListHandle>(null)
  const { shown, onScroll } = useGrowing(list, count ?? 0, (from, to) => rows.show(from, to + 20))
  const cards = useMemo(() => {
    const found: (TableRecord | undefined)[] = []
    for (let index = 0; index < shown; index += 1) found.push(rows.rowAt(index))
    const stay = found.filter(
      (row) => !row || !moves.some((move) => move.record.id === row.id && move.to !== key),
    )
    for (const { record, to } of moves) {
      if (to !== key || rows.find(record.id)) continue
      // Không sắp xếp thì thẻ theo thứ tự tạo, đặt đúng chỗ để lát nữa không nhảy.
      const after =
        query.sorts.length > 0 ? 0 : stay.findIndex((row) => row && row.seq > record.seq)
      stay.splice(after < 0 ? stay.length : after, 0, record)
    }
    return stay
  }, [rows, shown, version, moves, key, query.sorts])

  const change = cards.length - shown
  const [money] = query.measures
  const sum = money ? sums[money] : null
  const fields = useMemo(() => cardFields(table, config, by), [table, config, by])
  return (
    <>
      <header className="flex h-11 shrink-0 items-center gap-2 px-3">
        <span className="flex max-w-36 shrink-0">{lane.head}</span>
        <span className="text-[13px] text-muted tabular-nums">
          {count !== null && formatNumber(count + change, locale)}
        </span>
        {Boolean(sum) && (
          <span className="truncate text-[13px] text-muted tabular-nums">
            {Number(sum).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', COMPACT)} đ
          </span>
        )}
        {editable && (
          <IconButton
            icon="plus"
            label={t('data.addCard', { name: lane.name })}
            onClick={() => props.onAdd(lane.value === null ? {} : { [by]: lane.value })}
            className="-mr-2 ml-auto size-10 text-muted"
          />
        )}
      </header>
      <VList ref={list} onScroll={onScroll} className="min-h-0 flex-1">
        {cards.map((record, index) => (
          <div key={record?.id ?? index} className="px-2 pb-2">
            {record ? (
              <RecordCard
                table={table}
                record={record}
                fields={fields}
                to={pathOf(record.id)}
                opened={record.id === openedId}
                onDragStart={editable ? (event) => startDrag(event, record, key) : undefined}
              />
            ) : (
              <div className="h-24 rounded-2xl bg-secondary" />
            )}
          </div>
        ))}
      </VList>
    </>
  )
}

/** Một cột của Kanban. Cột nằm ngoài màn hình thì chưa hỏi máy chủ. */
export function KanbanLane(props: LaneProps) {
  const box = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  const [over, setOver] = useState(false)
  const { lane, editable, onMove } = props
  useEffect(() => {
    if (!box.current || seen) return
    const watcher = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setSeen(true),
      { rootMargin: '0px 300px' },
    )
    watcher.observe(box.current)
    return () => watcher.disconnect()
  }, [seen])
  return (
    <section
      ref={box}
      aria-label={lane.name}
      onDragOver={(event) => {
        if (!editable || !isRecordDrag(event)) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(event) => {
        setOver(false)
        const dropped = readDrop(event)
        if (!dropped) return
        event.preventDefault()
        const to = laneKey(lane.value)
        if (dropped.from !== to) onMove({ ...dropped, to })
      }}
      className={cx(
        'flex h-full w-72 shrink-0 snap-start flex-col rounded-2xl bg-row outline-2 -outline-offset-2 max-sm:w-[82vw]',
        over ? 'outline-accent' : 'outline-transparent',
      )}
    >
      {seen && <Cards {...props} />}
    </section>
  )
}
