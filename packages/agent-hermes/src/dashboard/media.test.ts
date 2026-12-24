import { expect, it } from 'vitest'
import { createMediaFilter, extractMedia } from './media'

it('tách file ra khỏi câu trả lời', () => {
  expect(
    extractMedia('Em gửi anh.\nMEDIA:/tmp/bao gia.xlsx\n`MEDIA:/a/b.png`\nMEDIA: `/c/d e.pdf`.'),
  ).toEqual({ text: 'Em gửi anh.\n\n.', files: ['/tmp/bao gia.xlsx', '/a/b.png', '/c/d e.pdf'] })
  expect(extractMedia('MEDIA:/a.pngMEDIA:/a.png').files).toEqual(['/a.png'])
  expect(extractMedia('MEDIA:C:\\Users\\a\\x.csv').files).toEqual(['C:\\Users\\a\\x.csv'])
  expect(extractMedia('Social MEDIA là gì')).toEqual({ text: 'Social MEDIA là gì', files: [] })
})

it('chữ hiện dần không lộ đường dẫn, dù thẻ bị cắt nhỏ', () => {
  const text = 'Đây ạ ME\nMEDIA:/tmp/a.png\nXong'
  const filter = createMediaFilter()
  expect([...text].map(filter).join('')).toBe('Đây ạ ME\n\nXong')
})
