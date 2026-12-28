import {
  barCells,
  barOf,
  dayNumber,
  dragged,
  GANTT_LEVELS,
  GANTT_SCALES,
  type GanttBar,
  type GanttFields,
  type GanttScale,
  ganttSpan,
  isoOf,
  localToday,
} from '@simple/chat-core'
import type { CellInput, CellValue, TableRecord } from '@simple/contracts'
import { formatDate, isFixed } from '@simple/contracts/table-values'
import { Button, Icon, Select } from '@simple/ui-web'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type StoreApi, useStore } from 'zustand'
import { useLocale } from '../../../../app/locale'
import { useColumns } from '../../../../lib/use-media'
import { type Columns, HEAD, ROW } from '../../grid/geometry'
import { useWindow } from '../../grid/use-window'
import { GanttRow, type RowHandlers } from './gantt-row'
import { TimelineGround, TimelineHead } from './timeline'
import { useBarDrag } from './use-bar-drag'

const PANE = { wide: 240, compact: 132 }
/** Vẽ mốc rộng hơn khung nhìn, để cuộn ngang một đoạn không phải vẽ lại. */
const CHUNK = 400

/** Phần của danh sách dòng mà Gantt cần. Trong app điện thoại thì dòng nằm ở phía app. */
export interface GanttRows {
  store: StoreApi<{ count: number | null; round: number; version: number }>
  show: (from: number, to: number) => void
  rowAt: (index: number) => TableRecord | undefined
  find: (id: string) => TableRecord | undefined
  edit: (record: TableRecord, cells: Record<string, CellValue>) => Promise<unknown>
}

/** Mỗi dòng là một thanh từ ngày bắt đầu tới ngày kết thúc. Kéo để dời, kéo hai đầu để đổi độ dài. */
export function GanttChart(props: {
  rows: GanttRows
  by: GanttFields
  /** Tên của cột đầu. */
  head: string
  titleOf: (record: TableRecord) => string
  editable: boolean
  openedId: string | undefined
  scale: GanttScale
  /** Phần dưới bị che, để cụm nút không nằm khuất. */
  bottom?: number
  onScale: (scale: GanttScale) => void
  onOpen: (id: string) => void
  onAdd: (cells: Record<string, CellInput>) => void
}) {
  const { t } = useLocale()
  const { rows, by, head, titleOf, editable, openedId, scale, bottom = 0, onScale, onAdd } = props
  const state = useStore(rows.store)
  const count = state.count ?? 0
  const pane = useColumns() === 1 ? PANE.compact : PANE.wide
  const [today] = useState(() => dayNumber(localToday()))
  const { first, days } = useMemo(() => ganttSpan(isoOf(today)), [today])
  const perDay = GANTT_SCALES[scale]
  const width = pane + days * perDay
  const scroller = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const columns = useMemo<Columns>(
    () => ({ number: pane, fields: [], widths: [0], lefts: [0], total: 0 }),
    [pane],
  )
  const { range, height, place, reveal } = useWindow(scroller, layer, count + 1, columns)
  useEffect(() => rows.show(range.from, Math.max(range.from, range.to)), [rows, range, count])

  /** Đoạn ngày đang nhìn, và đoạn rộng hơn để vẽ mốc. */
  const [look, setLook] = useState({ from: today - 10, to: today + 50 })
  const measure = useCallback(() => {
    const box = scroller.current
    if (!box) return
    const from = Math.floor(first + box.scrollLeft / perDay)
    const to = Math.ceil(first + (box.scrollLeft + box.clientWidth - pane) / perDay)
    setLook((old) => (old.from === from && old.to === to ? old : { from, to }))
  }, [first, perDay, pane])
  const chunk = Math.ceil(CHUNK / perDay)
  const drawn = {
    from: Math.floor(look.from / chunk) * chunk - chunk,
    to: Math.ceil(look.to / chunk) * chunk + chunk,
  }

  const goTo = useCallback(
    (day: number, smooth = true) => {
      const box = scroller.current
      if (!box) return
      const left = (day - first) * perDay - (box.clientWidth - pane) / 4
      box.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' })
      measure()
    },
    [first, perDay, pane, measure],
  )
  // Đổi mức thì giữ nguyên ngày đang nằm giữa khung.
  const middle = useRef<number>(undefined)
  useLayoutEffect(() => {
    const box = scroller.current
    if (!box) return
    // Lần đầu thì hôm nay nằm ở một phần tư bên trái, vì việc cần xem thường ở phía trước.
    const half = (box.clientWidth - pane) / 2
    const at = middle.current ?? today + half / 2 / perDay
    box.scrollLeft = (at - first) * perDay - half
    measure()
  }, [first, today, perDay, pane, measure])
  const onScroll = () => {
    place()
    measure()
    const box = scroller.current
    if (box) middle.current = first + (box.scrollLeft + (box.clientWidth - pane) / 2) / perDay
  }
  useEffect(() => {
    const box = scroller.current
    if (!box) return
    const watcher = new ResizeObserver(measure)
    watcher.observe(box)
    return () => watcher.disconnect()
  }, [measure])

  // Mở ra mà các việc đầu danh sách đều ở xa hôm nay thì đưa tới việc đầu tiên.
  const settled = useRef(-1)
  useEffect(() => {
    if (settled.current === state.round || state.count === null) return
    if (count > 0 && !rows.rowAt(0)) return
    if (settled.current >= 0) reveal(0, 0)
    settled.current = state.round
    const bars = Array.from({ length: Math.min(count, 15) }, (_, index) => {
      const record = rows.rowAt(index)
      return record && barOf(record, by)
    }).filter((bar) => bar !== undefined)
    const seen = bars.some((bar) => bar.to >= look.from && bar.from <= look.to)
    if (bars[0] && !seen) goTo(bars[0].from, false)
  })

  const write = (id: string, before: GanttBar | undefined, next: GanttBar) => {
    const record = rows.find(id)
    if (!record) return
    const cells = barCells(record, by, before, next)
    if (Object.keys(cells).length > 0) void rows.edit(record, cells)
  }
  const { dragging, begin, wasDragged } = useBarDrag({ scroller, perDay, onDrop: write })
  const canMove = editable && !isFixed(by.start) && !(by.end && isFixed(by.end))
  const canEnd = canMove && by.end !== undefined

  const latest = useRef({
    write,
    begin,
    goTo,
    wasDragged,
    onOpen: props.onOpen,
    first,
    perDay,
    pane,
  })
  latest.current = { write, begin, goTo, wasDragged, onOpen: props.onOpen, first, perDay, pane }
  const [on] = useState<RowHandlers>(() => ({
    open: (id) => {
      const now = latest.current
      if (!now.wasDragged()) now.onOpen(id)
    },
    begin: (event, id, bar, grip) => {
      const now = latest.current
      const left = scroller.current?.getBoundingClientRect().left ?? 0
      const x = event.clientX - left - now.pane + (scroller.current?.scrollLeft ?? 0)
      now.begin(event, { id, bar, grip, day: Math.floor(now.first + x / now.perDay) })
    },
    nudge: (id, bar, grip, step) => latest.current.write(id, bar, dragged(bar, grip, step)),
    goTo: (day) => latest.current.goTo(day),
  }))

  const wordsOf = (title: string, { from, to }: GanttBar) => {
    const [a, b] = [formatDate(isoOf(from)), formatDate(isoOf(to))]
    const length = t('gantt.days', { count: to - from + 1 })
    return from === to ? `${title} ${a}` : `${title} ${a} - ${b} (${length})`
  }
  const lines: number[] = []
  for (let row = range.from; row <= Math.min(range.to, count - 1); row += 1) lines.push(row)
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        onScroll={onScroll}
        style={{ '--pane': `${pane}px` } as React.CSSProperties}
        className="min-h-0 flex-1 overflow-auto overscroll-contain border-t border-line"
      >
        <div className="sticky top-0 z-20 flex" style={{ width }}>
          <div
            className="sticky left-0 z-30 flex shrink-0 items-center truncate border-r border-b border-line solid-row px-3 font-semibold"
            style={{ width: pane, height: HEAD }}
          >
            {head}
          </div>
          <div className="relative" style={{ width: days * perDay }}>
            <TimelineHead {...{ scale, first, perDay, today, ...drawn }} />
          </div>
        </div>
        <div
          className="relative overflow-clip"
          style={{
            height: Math.max(height - HEAD, 0),
            minHeight: `calc(100% - ${HEAD}px)`,
            width,
          }}
        >
          <div className="absolute inset-y-0 right-0" style={{ left: pane }}>
            <TimelineGround {...{ scale, first, perDay, today, ...drawn }} />
          </div>
          <div
            className="sticky left-0 h-full border-r border-line bg-surface"
            style={{ width: pane }}
          />
          <div ref={layer} className="absolute top-0 left-0">
            {lines.map((row) => {
              const record = rows.rowAt(row)
              const active = record !== undefined && dragging?.id === record.id
              const bar = active ? dragging.bar : record && barOf(record, by)
              const title = (record && titleOf(record)) || t('data.unnamed')
              const tint = by.tint?.choices.find(
                ({ id }) => id === record?.fields[by.tint?.id ?? ''],
              )
              return (
                <GanttRow
                  key={row}
                  top={(row - range.base) * ROW}
                  record={record}
                  title={title}
                  words={bar ? wordsOf(title, bar) : title}
                  bar={bar}
                  first={first}
                  perDay={perDay}
                  pane={pane}
                  width={width}
                  color={by.tint ? (tint?.color ?? 'gray') : undefined}
                  away={!bar ? 0 : bar.to < look.from ? -1 : bar.from > look.to ? 1 : 0}
                  canMove={canMove}
                  canEnd={canEnd}
                  active={active}
                  opened={record !== undefined && record.id === openedId}
                  awayLabel={t('gantt.goTo')}
                  on={on}
                />
              )
            })}
            {range.to >= count && state.count !== null && editable && (
              <div
                className="absolute left-0 flex"
                style={{ top: (count - range.base) * ROW, height: ROW, width }}
              >
                <button
                  type="button"
                  onClick={() => onAdd({ [by.start.id]: isoOf(today) })}
                  style={{ width: pane }}
                  className="sticky left-0 flex items-center gap-2 px-3 text-muted hover:text-ink"
                >
                  <Icon name="plus" size={18} />
                  <span className="truncate">{t('data.addRow')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div
        style={{ bottom: bottom + 16 }}
        className="absolute right-4 z-30 flex items-center rounded-full border border-line bg-surface p-1 shadow-pop"
      >
        <Select
          compact
          label={t('gantt.scale')}
          options={GANTT_LEVELS.map((value) => ({ value, label: t(`gantt.scale.${value}`) }))}
          value={scale}
          onChange={(next) => onScale(GANTT_LEVELS.find((item) => item === next) ?? 'week')}
        />
        <Button variant="quiet" onClick={() => goTo(today)}>
          {t('gantt.today')}
        </Button>
      </div>
    </div>
  )
}
