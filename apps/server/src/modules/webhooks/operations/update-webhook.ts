import { EventTypeSchema, Id, Webhook } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { WebhookUrl } from '../url'
import { getWebhook, patchWebhook } from '../webhooks.repo'

export const updateWebhook = defineOperation({
  name: 'webhooks.update',
  summary: 'Sửa hoặc bật tắt webhook',
  kind: 'mutation',
  input: z.object({
    id: Id,
    name: z.string().trim().min(1).max(80).optional(),
    url: WebhookUrl.optional(),
    events: z.array(EventTypeSchema).min(1).optional(),
    enabled: z.boolean().optional(),
  }),
  output: Webhook,
  permission: 'webhooks.manage',
  http: { method: 'PATCH', path: '/v1/webhooks/:id' },
  handler: async (ctx, { id, ...changes }) => {
    const current = await getWebhook(ctx.tx, id)
    return patchWebhook(ctx.tx, id, {
      name: changes.name ?? current.name,
      url: changes.url ?? current.url,
      events: changes.events ?? current.events,
      enabled: changes.enabled ?? current.enabled,
      disabledReason: changes.enabled ? null : current.disabledReason,
    })
  },
})
