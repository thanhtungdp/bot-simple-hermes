import type { FormulaColumn } from '@simple/contracts'
import { createTranslator } from '@simple/i18n'
import { describe, expect, it } from 'vitest'
import { insertAt, isInside, recipesFor, refOf } from './formula-text'

const column = (name: string, type: FormulaColumn['type'], table: string | null = null) => ({
  name: table ? `${table}.${name}` : name,
  type,
  table,
  many: table !== null,
})

describe('chèn vào công thức', () => {
  it('biết đang ở trong hàm hay không', () => {
    expect(isInside('SUM(')).toBe(true)
    expect(isInside('SUM({A}) + ')).toBe(false)
    expect(isInside('{Khối lượng (kg} * "(" ')).toBe(false)
  })

  it('cột của nhiều dòng tự được cộng hoặc đếm', () => {
    const value = column('Giá trị', 'money', 'Đơn hàng')
    expect(refOf(value, '')).toBe('SUM({Đơn hàng.Giá trị})')
    expect(refOf(value, 'AVG(')).toBe('{Đơn hàng.Giá trị}')
    expect(refOf(column('Mã', 'text', 'Đơn hàng'), '')).toBe('COUNT({Đơn hàng})')
    expect(refOf(column('Số', 'number'), '')).toBe('{Số}')
  })

  it('đặt con trỏ sau chữ vừa chèn', () => {
    expect(insertAt('{A} * ', 6, 6, () => '{B}')).toEqual({ text: '{A} * {B}', at: 9 })
    expect(insertAt('{A}', 3, 3, () => '{B}')).toEqual({ text: '{A} {B}', at: 7 })
  })

  it('gợi ý theo cột đang có', () => {
    const found = recipesFor(
      [
        column('Số lượng', 'number'),
        column('Đơn giá', 'money'),
        column('Phiếu', 'text', 'Thu tiền'),
        column('Số tiền', 'money', 'Thu tiền'),
      ],
      createTranslator('vi'),
    )
    expect(found.map(({ formula }) => formula)).toEqual([
      '{Số lượng} * {Đơn giá}',
      'SUM({Thu tiền.Số tiền})',
    ])
  })
})
