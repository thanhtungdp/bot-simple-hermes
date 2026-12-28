import type { Field, WidgetConfig } from '@simple/contracts'
import { createTranslator } from '@simple/i18n'
import { describe, expect, it } from 'vitest'
import { amountText, bucketText, changeOf, fitWidget, ticksOf } from './widgets'

const field = (id: string, type: Field['type']) => ({ id, name: id, type, choices: [] }) as unknown
const fields = [field('ten', 'text'), field('tien', 'money'), field('ngay', 'date')] as Field[]
const widget: WidgetConfig = {
  tableId: 't',
  name: '',
  type: 'number',
  measure: { field: 'tien', fn: 'sum' },
  by: null,
  dateField: null,
  unit: 'auto',
  filter: { match: 'all', conditions: [{ field: 'mat', op: 'empty' }] },
  desc: true,
}

describe('trang tổng quan', () => {
  it('số lớn thì viết gọn, số vừa thì viết đủ', () => {
    expect(amountText(35_900_000, 'VND', 'vi')).toBe('35.900.000 ₫')
    expect(amountText(1_254_000_000, 'VND', 'vi')).toBe('1,25 tỷ ₫')
    expect(amountText(1_254_000_000, null, 'en')).toBe('1.25B')
  })

  it('trục có mốc tròn, luôn chứa số 0', () => {
    expect(ticksOf([3, 87])).toEqual([0, 50, 100])
    expect(ticksOf([-30, 40, null])).toEqual([-40, -20, 0, 20, 40])
    expect(ticksOf([0.3])).toEqual([0, 0.1, 0.2, 0.3])
    expect(ticksOf([])).toEqual([0, 1])
  })

  it('so với kỳ trước', () => {
    expect(changeOf(110, 100)).toMatchObject({ way: 'up', percent: 10 })
    expect(changeOf(98.5, 100)).toMatchObject({ way: 'down', percent: 1.5 })
    expect(changeOf(1000, 100)?.times).toBe(10)
    expect(changeOf(5, 0)).toBeUndefined()
  })

  it('đổi loại ô thì chọn sẵn cột hợp và bỏ cột không còn', () => {
    expect(fitWidget({ ...widget, type: 'time' }, fields)).toMatchObject({ dateField: 'ngay' })
    const list = fitWidget({ ...widget, type: 'list' }, fields)
    expect(list).toMatchObject({ by: 'tien', measure: null, filter: { conditions: [] } })
    expect(fitWidget({ ...widget, type: 'bar' }, fields).by).toBeNull()
  })

  it('tên của khoảng thời gian', () => {
    const t = createTranslator('vi')
    expect(bucketText('2026-12-01', 'month', t)).toBe('12/2026')
    expect(bucketText('2026-12-21', 'week', t)).toBe('Tuần từ 21/12/2026')
    expect(bucketText('2026-12-21', 'day', t, true)).toBe('21/12')
  })
})
