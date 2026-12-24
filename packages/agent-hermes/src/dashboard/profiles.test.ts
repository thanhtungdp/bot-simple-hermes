import { expect, it } from 'vitest'
import { profileId } from './profiles'

it('đặt mã profile từ tên bot, không trùng và không đụng tên Hermes giữ riêng', () => {
  const none = new Set<string>()
  expect(profileId('Kế toán Đà Nẵng', none)).toBe('bot-ke-toan-da-nang')
  expect(profileId('Bot Báo giá', none)).toBe('bot-bao-gia')
  expect(profileId('test', none)).toBe('bot-test')
  expect(profileId('Kho', new Set(['bot-kho', 'bot-kho-2']))).toBe('bot-kho-3')
  expect(profileId('🤖', none)).toBe('bot-2')
  expect(profileId('a'.repeat(60), none)).toHaveLength(52)
})
