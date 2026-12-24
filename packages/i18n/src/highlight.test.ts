import { expect, it } from 'vitest'
import { findMatches, snippetOf } from './index'

const marked = (text: string, query: string) =>
  findMatches(text, query).map(([start, end]) => text.slice(start, end))

it('tìm không dấu nhưng tô đúng chữ có dấu', () => {
  expect(marked('Báo giá cửa Đại Phát', 'dai bao')).toEqual(['Báo', 'Đại'])
  expect(marked('🎉 Đơn đã giao', 'don DA')).toEqual(['Đơn', 'đã'])
  expect(marked('Báo giá'.normalize('NFD'), 'gia').map((s) => s.normalize('NFC'))).toEqual(['giá'])
  expect(marked('aaa', 'aa a')).toEqual(['aaa'])
  expect(marked('không có', 'xyz')).toEqual([])
})

it('đưa chỗ khớp lại gần đầu dòng', () => {
  const text = `${'mở đầu rất dài '.repeat(6)}báo giá cửa cuốn`
  const snippet = snippetOf(text, 'cua cuon')
  expect(snippet.startsWith('… ')).toBe(true)
  expect(snippet.indexOf('cửa')).toBeLessThan(40)
  expect(snippetOf('báo giá', 'gia')).toBe('báo giá')
})
