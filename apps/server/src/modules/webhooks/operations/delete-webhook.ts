import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { removeWebhook } from '../webhooks.repo'

export const deleteWebhook = defineOperation({
  name: 'webhooks.delete',
  summary: 'Xóa webhook cùng lịch sử gửi',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'webhooks.manage',
  http: { method: 'DELETE', path: '/v1/webhooks/:id' },
  handler: async (ctx, { id }) => {
    await removeWebhook(ctx.tx, id)
    return OK
  },
})
