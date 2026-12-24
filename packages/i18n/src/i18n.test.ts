import { describe, expect, it } from 'vitest'
import { en } from './en'
import { createTranslator, detectLocale, searchKey } from './index'
import { vi } from './vi'

const params = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('bản dịch', () => {
  it.each(Object.keys(vi) as (keyof typeof vi)[])('%s có cùng chỗ điền ở hai ngôn ngữ', (key) => {
    expect(en[key]).toBeTruthy()
    expect(params(en[key])).toEqual(params(vi[key]))
  })

  it('điền giá trị vào câu', () => {
    expect(createTranslator('vi')('chat.placeholder', { name: 'Báo Giá' })).toBe('Nhắn cho Báo Giá')
  })

  it('chọn ngôn ngữ theo trình duyệt', () => {
    expect(detectLocale(['fr-FR', 'en-US'])).toBe('en')
    expect(detectLocale(['ja'])).toBe('vi')
  })

  it('tìm không dấu', () => {
    expect(searchKey('Đơn Báo Giá')).toBe('don bao gia')
  })
})
