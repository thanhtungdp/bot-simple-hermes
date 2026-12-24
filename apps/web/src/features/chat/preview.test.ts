import { createTranslator } from '@simple/i18n'
import { expect, it } from 'vitest'
import { previewOf } from './preview'

const t = createTranslator('vi')
const textOf = (text: string) => previewOf({ text, files: [] }, t)

it('bỏ ký hiệu Markdown nhưng không làm hỏng chữ thường', () => {
  expect(textOf('## Báo giá\n\nXem **3 mẫu** ở [đây](https://a.vn)\n- một')).toBe(
    'Báo giá Xem 3 mẫu ở đây một',
  )
  expect(textOf('2 * 3 = 6, ten_file_moi')).toBe('2 * 3 = 6, ten_file_moi')
})
