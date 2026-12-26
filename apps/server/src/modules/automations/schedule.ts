import type { AutomationTrigger } from '@simple/contracts'

/** Việt Nam không đổi giờ theo mùa. */
const OFFSET_MS = 7 * 3_600_000
const DAY_MS = 86_400_000

/** Lần tới đồng hồ ở Việt Nam chỉ đúng giờ này. */
export function nextRun(trigger: AutomationTrigger, now = new Date()): Date | null {
  if (trigger.type !== 'date') return null
  const local = now.getTime() + OFFSET_MS
  const today = Math.floor(local / DAY_MS) * DAY_MS + trigger.hour * 3_600_000
  return new Date((today > local ? today : today + DAY_MS) - OFFSET_MS)
}

export const localDay = (at: Date) => new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10)

/** Hôm nay chạy cho các dòng có ngày này. "Trước 3 ngày" thì là ba ngày sau hôm nay. */
export const targetDay = (day: string, days: number) =>
  new Date(Date.parse(day) - days * DAY_MS).toISOString().slice(0, 10)
