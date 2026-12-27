import type { Field } from '@simple/contracts'
import {
  CURRENCIES,
  formatMoney,
  guessCurrency,
  parseNumber,
  symbolOf,
} from '@simple/contracts/table-values'
import { describe, expect, it } from 'vitest'
import { newFields } from './import-plan'
import { editText, readPasted, readTyped, typingText } from './values'

describe('nhiều đơn vị tiền tệ', () => {
  it('viết số tiền theo đơn vị và ngôn ngữ', () => {
    expect(formatMoney(1_250_000, 'VND', 'vi')).toBe('1.250.000 ₫')
    expect(formatMoney(1250.5, 'USD', 'vi')).toBe('1.250,50 $')
    expect(formatMoney(1250.5, 'USD', 'en')).toBe('$1,250.50')
    expect(formatMoney(-12, 'EUR', 'en')).toBe('-€12.00')
    expect(formatMoney(12, 'CHF', 'en')).toBe('CHF 12.00')
    expect(formatMoney(1250, 'JPY', 'en')).toBe('¥1,250')
    expect(formatMoney(1.5, 'KWD', 'en')).toBe('KWD 1.500')
    expect(formatMoney(0.0035, 'USD', 'en')).toBe('$0.0035')
  })

  it('trộn đơn vị thì chỉ còn số, máy chủ bản cũ thì là tiền Việt', () => {
    expect(formatMoney(1250, null, 'vi')).toBe('1.250')
    expect(formatMoney(1250, undefined, 'vi')).toBe('1.250 ₫')
  })

  it.each([
    ['$1,250.50', 1250.5],
    ['1.250,50 €', 1250.5],
    ['-$12', -12],
    ['$-12', -12],
    ['CHF 12', 12],
    ['12 usd', 12],
    ['US$ 5', 5],
    ['RM 1,000.00', 1000],
    ['12,5 triệu', 12_500_000],
    ['1,2 tỷ đồng', 1_200_000_000],
    ['90k', 90_000],
    ['1.200 đ', 1200],
    ['20 trđ', 20_000_000],
  ])('đọc được %s', (text, value) => {
    expect(parseNumber(text, true)).toBe(value)
  })

  it.each(['5m', 'phòng 5', '12abc', '$', '1/2'])('không nhận nhầm %s', (text) => {
    expect(parseNumber(text)).toBeNull()
  })

  it('mọi đơn vị viết ra rồi đọc lại vẫn đúng số', () => {
    for (const code of CURRENCIES) {
      for (const locale of ['vi', 'en'] as const) {
        expect(parseNumber(formatMoney(1_234_500, code, locale)), `${code} ${locale}`).toBe(
          1_234_500,
        )
      }
    }
  })

  it('ô sửa hiện kèm ký hiệu, lúc gõ thì chỉ còn số', () => {
    const field = { type: 'money', currency: 'USD' } as Field
    expect(editText(field, 12.5, 'en')).toBe('$12.50')
    expect(typingText(field, 12.5, 'en')).toBe('12.5')
    expect(readTyped(field, '$12.50')).toBe(12.5)
  })

  it('dán hay nhập từ Excel thì đoán đơn vị theo ký hiệu', () => {
    expect(guessCurrency(['', '12', '€ 5'])).toBe('EUR')
    expect(guessCurrency(['5.000đ'])).toBe('VND')
    expect(guessCurrency(['12', '13'])).toBeUndefined()
    for (const code of CURRENCIES) expect(guessCurrency([`12 ${symbolOf(code)}`])).toBe(code)
    expect(readPasted('Tên\tGiá\nA\t$5\nB\t$7', 'Cột').fields).toEqual([
      { name: 'Tên', type: 'text' },
      { name: 'Giá', type: 'money', currency: 'USD' },
    ])
    const columns = [{ name: 'Giá', sample: '', target: { create: 'money' as const } }]
    expect(newFields([['£5']], columns, 'VND').get(0)?.currency).toBe('GBP')
    expect(newFields([[5]], columns, 'JPY').get(0)?.currency).toBe('JPY')
  })
})
