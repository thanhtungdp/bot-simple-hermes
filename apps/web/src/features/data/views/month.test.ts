import { expect, it } from 'vitest'
import { daysOf, shiftMonth } from './month'

it('tờ lịch trọn tuần, bắt đầu từ thứ Hai', () => {
  const days = daysOf('2026-12')
  expect([days[0], days.at(-1), days.length]).toEqual(['2026-11-30', '2027-01-03', 35])
  expect(daysOf('2027-02')).toHaveLength(28)
  expect(daysOf('2026-08')).toHaveLength(42)
})

it('sang tháng khác qua năm mới', () => {
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  expect(shiftMonth('2026-01', -1)).toBe('2025-12')
})
