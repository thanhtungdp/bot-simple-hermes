import { expect, it } from 'vitest'
import { botRequest } from './bot-command'

it('nhận lệnh /bot và phần yêu cầu đi kèm', () => {
  expect(botRequest('/bot ba bot: kho, sale')).toBe('ba bot: kho, sale')
  expect(botRequest(' /BOT ')).toBe('')
  expect(botRequest('/bots làm gì')).toBeNull()
  expect(botRequest('nhờ /bot')).toBeNull()
})
