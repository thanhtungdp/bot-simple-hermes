import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { browserSession } from '../browser-session'
import { saveDevice } from '../notifications.repo'

export const registerDevice = defineOperation({
  name: 'notifications.registerDevice',
  summary: 'Bật thông báo đẩy cho app trên điện thoại đang đăng nhập',
  kind: 'mutation',
  input: z.object({
    token: z
      .string()
      .max(200)
      .regex(/^Expo(nent)?PushToken\[[\w-]+\]$/, 'Không phải mã nhận thông báo của Expo'),
    platform: z.enum(['android', 'ios']),
  }),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/push/devices' },
  handler: async ({ tx, principal }, input) => {
    await saveDevice(tx, { ...input, sessionId: browserSession(principal) })
    return OK
  },
})
