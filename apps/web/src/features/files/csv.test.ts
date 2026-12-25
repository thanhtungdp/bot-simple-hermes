import { extensionOf, kindOf } from '@simple/chat-core'
import { expect, it } from 'vitest'
import { parseCsv } from './csv'

it('đọc CSV có dấu nháy, xuống dòng trong ô và dấu chấm phẩy', () => {
  const text = '\uFEFFMẫu;Ghi chú\r\n"Cửa ""lớn""";"dòng 1\ndòng 2; hết"\r\nB2;'
  expect(parseCsv(text, 100)).toEqual([
    ['Mẫu', 'Ghi chú'],
    ['Cửa "lớn"', 'dòng 1\ndòng 2; hết'],
    ['B2', ''],
  ])
  expect(parseCsv('a,b\n1,2\n3,4', 2)).toHaveLength(2)
  expect(parseCsv('', 5)).toEqual([])
})

it('chọn cách xem theo tên file, loại do máy gửi chỉ để bổ sung', () => {
  const kind = (name: string, mime = 'application/octet-stream') => kindOf({ name, mime })
  expect(kind('báo giá.XLSX')).toBe('sheet')
  expect(kind('a.csv', 'text/plain')).toBe('sheet')
  expect(kind('ảnh', 'image/png')).toBe('image')
  expect(kind('ảnh.png')).toBe('other')
  expect(kind('hình.svg', 'image/svg+xml')).toBe('text')
  expect(kind('a.docx')).toBe('other')
  expect(extensionOf('báo giá.xlsx')).toBe('XLSX')
})
