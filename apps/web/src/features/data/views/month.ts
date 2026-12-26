const DAY = 86_400_000
const iso = (time: number) => new Date(time).toISOString().slice(0, 10)

/** `2026-12` cách `step` tháng. */
export function shiftMonth(month: string, step: number): string {
  const [year = 0, at = 1] = month.split('-').map(Number)
  return iso(Date.UTC(year, at - 1 + step, 1)).slice(0, 7)
}

/** Mọi ngày trên tờ lịch của một tháng, trọn tuần, bắt đầu từ thứ Hai. */
export function daysOf(month: string): string[] {
  const [year = 0, at = 1] = month.split('-').map(Number)
  const first = Date.UTC(year, at - 1, 1)
  const last = Date.UTC(year, at, 0)
  const before = (new Date(first).getUTCDay() + 6) % 7
  const length = Math.ceil((before + new Date(last).getUTCDate()) / 7) * 7
  return Array.from({ length }, (_, index) => iso(first + (index - before) * DAY))
}
