import { MailSettings } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { readSetting } from '../../../platform/settings'

export const getMailSettings = defineOperation({
  name: 'mail.get',
  summary: 'Cài đặt gửi email, không kèm mật khẩu',
  kind: 'query',
  input: z.object({}),
  output: z.object({ settings: MailSettings.nullable() }),
  permission: 'system.manage',
  http: { method: 'GET', path: '/v1/mail' },
  handler: async (ctx) => ({ settings: await readSetting(ctx.tx, 'mail') }),
})
