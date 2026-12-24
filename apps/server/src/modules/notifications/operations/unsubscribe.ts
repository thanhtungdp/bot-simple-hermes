import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { browserSession } from '../browser-session'
import { removeSubscription } from '../notifications.repo'

export const unsubscribe = defineOperation({
  name: 'notifications.unsubscribe',
  summary: 'Tắt thông báo đẩy cho trình duyệt đang đăng nhập',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/push/unsubscribe' },
  handler: async ({ tx, principal }) => {
    await removeSubscription(tx, browserSession(principal))
    return OK
  },
})
