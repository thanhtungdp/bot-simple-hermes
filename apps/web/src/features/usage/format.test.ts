import { expect, it } from 'vitest'
import { compact, dayName, duration, money } from './format'

const plain = (text: string) => text.replace(/\s/g, ' ')

it('viết gọn số, tiền, thời gian và ngày theo ngôn ngữ', () => {
  expect(compact(12_345, 'en')).toBe('12.3K')
  expect(plain(compact(12_345, 'vi'))).toBe('12,3 N')
  expect(money(0.0123, 'en')).toBe('$0.0123')
  expect(money(12.345, 'en')).toMatch(/^\$12\.3[45]$/)
  expect(duration(8.44, 'en')).toBe('8.4 sec')
  expect(duration(90, 'en')).toBe('1.5 min')
  expect(dayName('2026-12-25', 'en')).toBe('12/25')
})
