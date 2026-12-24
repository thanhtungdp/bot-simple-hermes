import { Id, WebhookDelivery } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { queueDelivery } from '../delivery/queue'
import { getWebhook, toDelivery } from '../webhooks.repo'

export const testWebhook = defineOperation({
  name: 'webhooks.test',
  summary: 'Gửi thử một sự kiện webhook.test',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: WebhookDelivery,
  permission: 'webhooks.manage',
  http: { method: 'POST', path: '/v1/webhooks/:id/test' },
  emits: ['webhook.test'],
  handler: async (ctx, { id }) => {
    await getWebhook(ctx.tx, id)
    const eventId = await ctx.emit('webhook.test', { webhookId: id })
    return toDelivery(
      await queueDelivery(ctx.tx, { webhookId: id, eventId, eventType: 'webhook.test' }),
    )
  },
})
