import type { DateUnit, Period, WidgetConfig } from '@simple/contracts'

export interface Range {
  from: string
  to: string
}

const DAY = 86_400_000
const at = (iso: string) => new Date(`${iso}T00:00:00Z`)
const text = (date: Date) => date.toISOString().slice(0, 10)
export const addDays = (iso: string, days: number) => text(new Date(at(iso).getTime() + days * DAY))
const daysIn = ({ from, to }: Range) => (at(to).getTime() - at(from).getTime()) / DAY + 1

/** Lùi hoặc tiến theo tháng. Ngày 31 mà tháng kia ngắn hơn thì lấy ngày cuối tháng. */
export function addMonths(iso: string, months: number): string {
  const date = at(iso)
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(date.getUTCDate(), last))
  return text(first)
}

const monthOf = (iso: string) => `${iso.slice(0, 7)}-01`
const shift = ({ from, to }: Range, months: number): Range => ({
  from: addMonths(from, months),
  to: addMonths(to, months),
})

/**
 * Kỳ đang xem và kỳ liền trước để so. Kỳ đang dở, như tháng này, thì chỉ so với đúng ngần ấy ngày
 * của kỳ trước, để đầu tháng không bị báo là tụt.
 */
export function rangeOf(period: Period, today: string): { now: Range; before: Range } | null {
  const month = monthOf(today)
  const back = (days: number) => {
    const now = { from: addDays(today, 1 - days), to: today }
    return { now, before: { from: addDays(now.from, -days), to: addDays(now.from, -1) } }
  }
  switch (period) {
    case 'last30':
      return back(30)
    case 'last90':
      return back(90)
    case 'thisMonth': {
      const now = { from: month, to: today }
      return { now, before: shift(now, -1) }
    }
    case 'lastMonth': {
      const from = addMonths(month, -1)
      return {
        now: { from, to: addDays(month, -1) },
        before: { from: addMonths(month, -2), to: addDays(from, -1) },
      }
    }
    case 'thisYear': {
      const now = { from: `${today.slice(0, 4)}-01-01`, to: today }
      return { now, before: shift(now, -12) }
    }
    case 'last12': {
      const now = { from: addMonths(month, -11), to: today }
      return { now, before: shift(now, -12) }
    }
    case 'all':
      return null
  }
}

const SIZES: [DateUnit, number][] = [
  ['day', 1],
  ['week', 7],
  ['month', 30],
  ['year', 365],
]
/** Nhiều cột hơn mức này thì chuyển sang khoảng dài hơn. */
const MAX_BUCKETS = 120
const COMFORT = 45

/** Mỗi cột của biểu đồ dài bao lâu. Lựa chọn làm biểu đồ quá dày hoặc chỉ còn một cột thì tự đổi. */
export function unitOf(wanted: WidgetConfig['unit'], range: Range | null): DateUnit {
  if (!range) return wanted === 'auto' || wanted === 'day' || wanted === 'week' ? 'month' : wanted
  const days = daysIn(range)
  const known = SIZES.find(([unit]) => unit === wanted)
  if (known && days / known[1] <= MAX_BUCKETS && days / known[1] >= 2) return known[0]
  return SIZES.find(([, size]) => days / size <= COMFORT)?.[0] ?? 'year'
}

/** Ngày đầu của khoảng chứa ngày này, giống `date_trunc` của PostgreSQL. Tuần bắt đầu thứ Hai. */
export function bucketOf(iso: string, unit: DateUnit): string {
  if (unit === 'day') return iso
  if (unit === 'week') return addDays(iso, -((at(iso).getUTCDay() + 6) % 7))
  return unit === 'month' ? monthOf(iso) : `${iso.slice(0, 4)}-01-01`
}

/** Mọi khoảng trong kỳ, kể cả khoảng không có dòng nào, để biểu đồ không nhảy cóc. */
export function bucketsOf(range: Range, unit: DateUnit): string[] {
  const list: string[] = []
  const last = bucketOf(range.to, unit)
  for (let key = bucketOf(range.from, unit); key <= last; ) {
    list.push(key)
    if (unit === 'day') key = addDays(key, 1)
    else if (unit === 'week') key = addDays(key, 7)
    else key = addMonths(key, unit === 'month' ? 1 : 12)
  }
  return list.slice(-MAX_BUCKETS)
}
