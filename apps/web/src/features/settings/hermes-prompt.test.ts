import { expect, it } from 'vitest'
import en from '../../../../../docs/hermes.md?raw'
import vi from '../../../../../docs/hermes.vi.md?raw'
import { hermesPrompt } from './hermes-prompt'

it('tài liệu in đúng đoạn mà nút Chép trong app đưa ra', () => {
  expect(vi).toContain(hermesPrompt('vi', 'https://chat.congty.vn'))
  expect(en).toContain(hermesPrompt('en', 'https://chat.example.com'))
})
