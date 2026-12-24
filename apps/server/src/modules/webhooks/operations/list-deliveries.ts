import { Id, WebhookDelivery } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findDeliveries } from '../webhooks.repo'

export const listDeliveries = defineOperation({
  name: 'webhooks.listDeliveries',
  summary: 'Lịch sử gửi của một webhook, mới nhất trước',
  kind: 'query',
  input: z.object({
    id: Id,
    before: Id.optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
  output: z.object({ items: z.array(WebhookDelivery) }),
  permission: 'webhooks.manage',
  http: { method: 'GET', path: '/v1/webhooks/:id/deliveries' },
  handler: async (ctx, input) => ({ items: await findDeliveries(ctx.tx, input) }),
})
