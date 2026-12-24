import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { browserSession } from '../browser-session'
import { saveSubscription } from '../notifications.repo'
import { isPushEndpoint } from '../push-hosts'

const bytes = (length: number) =>
  z
    .base64url()
    .refine((value) => Buffer.from(value, 'base64url').length === length, `Phải dài ${length} byte`)

export const subscribe = defineOperation({
  name: 'notifications.subscribe',
  summary: 'Bật thông báo đẩy cho trình duyệt đang đăng nhập',
  kind: 'mutation',
  input: z.object({
    endpoint: z
      .string()
      .max(2000)
      .refine(isPushEndpoint, 'Không phải địa chỉ của một dịch vụ thông báo đã biết'),
    p256dh: bytes(65),
    auth: bytes(16),
  }),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/push/subscribe' },
  handler: async ({ tx, principal }, input) => {
    await saveSubscription(tx, { ...input, sessionId: browserSession(principal) })
    return OK
  },
})
