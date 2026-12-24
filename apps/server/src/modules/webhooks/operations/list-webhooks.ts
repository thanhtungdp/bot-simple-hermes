import { Webhook } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findWebhooks } from '../webhooks.repo'

export const listWebhooks = defineOperation({
  name: 'webhooks.list',
  summary: 'Danh sách webhook',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Webhook) }),
  permission: 'webhooks.manage',
  http: { method: 'GET', path: '/v1/webhooks' },
  handler: async (ctx) => ({ items: await findWebhooks(ctx.tx) }),
})
