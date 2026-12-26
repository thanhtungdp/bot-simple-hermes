import type { RowsQuery, TableRows } from '@simple/chat-core'
import type { Condition, TableRecord } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { cx, IconButton } from '@simple/ui-web'
import { type DragEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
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

/** Thẻ vừa được thả từ cột này sang cột khác. */
export interface Move {
  record: TableRecord
  from: string
  to: string
}
export const laneKey = (value: string | null) => value ?? ''

interface LaneProps extends ViewProps {
  lane: LaneInfo
  by: string
  /** Thẻ vừa thả xong, cột có thẻ này cuộn tới nó. */
  landed: string | undefined
  onMove: (move: Move) => void
  /** Đưa các dòng của cột cho bảng Kanban, để dời thẻ giữa hai cột. Trả về hàm gỡ ra. */
  onRows: (key: string, rows: TableRows) => () => void
}

function Cards(props: LaneProps) {
  const { t, locale } = useLocale()
  const { table, config, query, lane, by, landed, editable, openedId, pathOf, onRows } = props
  const key = laneKey(lane.value)
  const mine = useMemo<RowsQuery>(() => {
    const only: Condition =
      lane.value === null ? { field: by, op: 'empty' } : { field: by, op: 'is', value: lane.value }
    return { ...query, also: [only] }
  }, [query, by, lane.value])
  const rows = useRows(table, mine)
  const { count, version, sums } = useStore(rows.store)
  useEffect(() => onRows(key, rows), [onRows, key, rows])

  const list = useRef<VListHandle>(null)
  const { shown, onScroll } = useGrowing(list, count ?? 0, (from, to) => rows.show(from, to + 20))
  const cards = useMemo(
    () => Array.from({ length: shown }, (_, index) => rows.rowAt(index)),
    [rows, shown, version],
  )
  useEffect(() => {
    const at = landed ? cards.findIndex((card) => card?.id === landed) : -1
    if (at >= 0) list.current?.scrollToIndex(at, { align: 'nearest', smooth: true })
  }, [landed])

  const [money] = query.measures
  const sum = money ? sums[money] : null
  const fields = useMemo(() => cardFields(table, config, by), [table, config, by])
  return (
    <>
      <header className="flex h-11 shrink-0 items-center gap-2 px-3">
        <span className="flex max-w-36 shrink-0">{lane.head}</span>
        <span className="text-[13px] text-muted tabular-nums">
          {count !== null && formatNumber(count, locale)}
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
                opened={record.id === openedId || record.id === landed}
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

/** Safari không cho biết con trỏ rời sang đâu, nên so vị trí thay vì nhìn `relatedTarget`. */
function isOutside({ currentTarget, clientX, clientY }: DragEvent) {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect()
  return clientX <= left || clientX >= right || clientY <= top || clientY >= bottom
}

/** Một cột của Kanban. Cột nằm ngoài màn hình thì chưa hỏi máy chủ. */
export function KanbanLane(given: LaneProps) {
  // Dời thẻ là sửa cột đang chia, nên cột chỉ được xem thì thẻ đứng yên.
  const locked = given.table.fields.find(({ id }) => id === given.by)?.locked
  const props = { ...given, editable: given.editable && !locked }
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
        event.dataTransfer.dropEffect = 'move'
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (isOutside(event)) setOver(false)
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
