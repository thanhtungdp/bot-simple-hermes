import { Id, WebhookDelivery } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { requeueDelivery } from '../delivery/queue'
import { toDelivery } from '../webhooks.repo'

export const resendDelivery = defineOperation({
  name: 'webhooks.resend',
  summary: 'Gửi lại một lượt đã xong hoặc đã lỗi',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: WebhookDelivery,
  permission: 'webhooks.manage',
  http: { method: 'POST', path: '/v1/webhook-deliveries/:id/resend' },
  handler: async (ctx, { id }) => toDelivery(await requeueDelivery(ctx.tx, id)),
})
