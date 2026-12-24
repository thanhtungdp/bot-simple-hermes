import { expect, it } from 'vitest'
import { toMarkdown } from './format'

it('chữ thường giữ nguyên số tiền, link, dòng và không thành định dạng', () => {
  expect(toMarkdown('+5.000.000đ\nTừ: NGUYEN_VAN_A *vip*\n\nhttps://a.vn/x_y?z=1', undefined)).toBe(
    '+5.000.000đ  \nTừ: NGUYEN_VAN_A \\*vip\\*\n\nhttps://a.vn/x_y?z=1',
  )
  expect(toMarkdown('1. một\n- hai', undefined)).toBe('1\\. một  \n\\- hai')
})

it('HTML kiểu Telegram', () => {
  expect(toMarkdown('<b>Số dư</b>: 5 &lt; 6 <a href="https://a.vn">xem</a>', 'HTML')).toBe(
    '**Số dư**: 5 \\< 6 [xem](<https://a.vn>)',
  )
  expect(toMarkdown('Mã <code>a_*b</code>', 'html')).toBe('Mã `a_*b`')
  expect(toMarkdown('<pre><code>a\nb</code></pre>', 'html')).toContain('```\na\nb\n```')
})

it('Markdown kiểu Telegram', () => {
  expect(toMarkdown('*Số dư* và **đậm**\n5 * 3', 'MarkdownV2')).toBe(
    '**Số dư** và **đậm**  \n5 * 3',
  )
})
