import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { browserSession } from '../browser-session'
import { removeDeviceOf, removeSubscription } from '../notifications.repo'

export const unsubscribe = defineOperation({
  name: 'notifications.unsubscribe',
  summary: 'Tắt thông báo đẩy cho trình duyệt hoặc điện thoại đang đăng nhập',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/push/unsubscribe' },
  handler: async ({ tx, principal }) => {
    const sessionId = browserSession(principal)
    await removeSubscription(tx, sessionId)
    await removeDeviceOf(tx, sessionId)
    return OK
  },
})
