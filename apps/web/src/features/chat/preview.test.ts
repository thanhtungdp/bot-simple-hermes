import { expect, it } from 'vitest'
import { previewOf } from './preview'

it('bỏ ký hiệu Markdown nhưng không làm hỏng chữ thường', () => {
  expect(previewOf('## Báo giá\n\nXem **3 mẫu** ở [đây](https://a.vn)\n- một')).toBe(
    'Báo giá Xem 3 mẫu ở đây một',
  )
  expect(previewOf('2 * 3 = 6, ten_file_moi')).toBe('2 * 3 = 6, ten_file_moi')
})
