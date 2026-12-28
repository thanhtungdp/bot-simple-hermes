import type { Field, TableRecord, ViewConfig } from '@simple/contracts'
import { GROUP_TYPES } from '@simple/contracts/table-values'

const DAY_MS = 86_400_000

/** Bề rộng một ngày ở từng mức. */
export const GANTT_SCALES = { day: 38, week: 14, month: 5, quarter: 2 } as const
export type GanttScale = keyof typeof GANTT_SCALES
export const GANTT_LEVELS = Object.keys(GANTT_SCALES) as GanttScale[]

/** Dòng thời gian dài chừng này ngày về mỗi phía của hôm nay. */
const REACH = 3_700

export const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY_MS)
export const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10)

/** Ngày đầu tiên và số ngày của cả dòng thời gian, bắt đầu từ thứ Hai. */
export function ganttSpan(today: string) {
  const start = dayNumber(today) - REACH
  // Ngày số 0 là thứ Năm.
  return { first: start - ((((start + 3) % 7) + 7) % 7), days: REACH * 2 }
}

export interface GanttFields {
  start: Field
  end: Field | undefined
  tint: Field | undefined
}
export function ganttFields(
  fields: readonly Field[],
  { by, until, tint }: Pick<ViewConfig, 'by' | 'until' | 'tint'>,
): GanttFields | undefined {
  const dates = fields.filter(({ type }) => GROUP_TYPES.gantt.includes(type))
  const start = dates.find(({ id }) => id === by) ?? dates[0]
  if (!start) return undefined
  return {
    start,
    end: dates.find(({ id }) => id === until && id !== start.id),
    tint: fields.find(({ id, type }) => id === tint && type === 'select'),
  }
}

/** Ngày đầu và ngày cuối của một việc, tính cả hai đầu. */
export interface GanttBar {
  from: number
  to: number
}
/** Chỉ có một ngày thì là việc một ngày. Ngày cuối trước ngày đầu thì coi như việc một ngày. */
export function barOf(record: TableRecord, { start, end }: GanttFields): GanttBar | undefined {
  const read = (field: Field | undefined) => {
    const value = field && record.fields[field.id]
    return typeof value === 'string' ? dayNumber(value) : undefined
  }
  const [from, to] = [read(start), read(end)]
  const first = from ?? to
  if (first === undefined) return undefined
  return { from: first, to: Math.max(first, to ?? first) }
}

export type GanttGrip = 'move' | 'from' | 'to'
export const dragged = ({ from, to }: GanttBar, grip: GanttGrip, by: number): GanttBar => {
  if (grip === 'move') return { from: from + by, to: to + by }
  if (grip === 'from') return { from: Math.min(from + by, to), to }
  return { from, to: Math.max(from, to + by) }
}

/** Những ô cần ghi sau khi kéo. Ô đang trống mà không ai đụng tới thì để trống. */
export function barCells(
  record: TableRecord,
  { start, end }: GanttFields,
  before: GanttBar | undefined,
  next: GanttBar,
): Record<string, string> {
  const cells: Record<string, string> = {}
  const moved = before !== undefined && next.to - next.from === before.to - before.from
  const put = (field: Field | undefined, from: number | undefined, to: number) => {
    if (!field || from === to) return
    // Chỉ dời đi thì ô đang trống vẫn trống. Kéo dài ra hoặc vẽ mới thì ô đó mới có ngày.
    if (moved && typeof record.fields[field.id] !== 'string') return
    cells[field.id] = isoOf(to)
  }
  put(start, before?.from, next.from)
  put(end, before?.to, next.to)
  return cells
}

export interface GanttTick {
  day: number
  days: number
  /** Ngày của mốc, để viết chữ theo ngôn ngữ. */
  iso: string
}
const nextMonth = (day: number, step: number) => {
  const date = new Date(day * DAY_MS)
  return dayNumber(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1))
      .toISOString()
      .slice(0, 10),
  )
}

/** Các mốc trong đoạn đang nhìn. `size` là tháng: 1, 3 hoặc 12. */
export function monthTicks(from: number, to: number, size: 1 | 3 | 12): GanttTick[] {
  const ticks: GanttTick[] = []
  const month = new Date(from * DAY_MS).getUTCMonth()
  let day = nextMonth(from, -(month % size))
  while (day <= to) {
    const next = nextMonth(day, size)
    ticks.push({ day, days: next - day, iso: isoOf(day) })
    day = next
  }
  return ticks
}
/** Mốc từng ngày, hoặc từng tuần bắt đầu từ thứ Hai. */
export function dayTicks(from: number, to: number, size: 1 | 7): GanttTick[] {
  const start = size === 1 ? from : from - ((((from + 3) % 7) + 7) % 7)
  const ticks: GanttTick[] = []
  for (let day = start; day <= to; day += size) ticks.push({ day, days: size, iso: isoOf(day) })
  return ticks
}
