import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { clearSetting } from '../../../platform/settings'

export const turnOffMail = defineOperation({
  name: 'mail.turnOff',
  summary: 'Tắt gửi email và xóa mật khẩu đã lưu',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'DELETE', path: '/v1/mail' },
  handler: async (ctx) => {
    await clearSetting(ctx.tx, 'mail')
    return OK
  },
})
