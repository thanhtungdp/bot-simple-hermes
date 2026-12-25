import { expect, it } from 'vitest'
import { createTranslator } from './index'
import { plainText, previewOf } from './preview'

const t = createTranslator('vi')
const textOf = (text: string) => previewOf({ text, files: [] }, t)

it('bỏ ký hiệu Markdown nhưng không làm hỏng chữ thường', () => {
  expect(textOf('## Báo giá\n\nXem **3 mẫu** ở [đây](https://a.vn)\n- một')).toBe(
    'Báo giá Xem 3 mẫu ở đây một',
  )
  expect(textOf('2 * 3 = 6, ten_file_moi')).toBe('2 * 3 = 6, ten_file_moi')
})

it('không bỏ nhầm số tiền có dấu cộng', () => {
  expect(textOf('**+5.000.000đ**  \nMã: ten\\_file')).toBe('+5.000.000đ Mã: ten_file')
})

it('tin thoại thì nói là tin thoại', () => {
  expect(previewOf({ text: '', files: [{ name: 'voice.m4a', duration: 4 }] }, t)).toBe(
    '🎤 Tin thoại',
  )
})

it('bảng thì bỏ đường kẻ, giữ các ô', () => {
  expect(textOf('Giá:\n\n| Mẫu | SL |\n|---|---:|\n| A50 | 2 |')).toBe('Giá: Mẫu · SL A50 · 2')
  expect(textOf('lọc a | b')).toBe('lọc a | b')
})

it('chữ để chọn giữ xuống dòng và link', () => {
  expect(plainText('## Giá\n- **5 triệu**\n- xem [bảng giá](https://a.vn/gia)')).toBe(
    'Giá\n- 5 triệu\n- xem bảng giá (https://a.vn/gia)',
  )
})
