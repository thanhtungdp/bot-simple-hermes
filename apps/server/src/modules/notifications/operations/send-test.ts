import { OK, Ok } from '@simple/contracts'
import { pushQueue } from '@simple/db'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

export const sendTest = defineOperation({
  name: 'notifications.test',
  summary: 'Gửi thử một thông báo tới các máy của chính mình',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/push/test' },
  handler: async ({ tx, userId }) => {
    await tx
      .insert(pushQueue)
      .values({ userId, kind: 'test', refId: userId, sendAfter: new Date() })
    return OK
  },
})
