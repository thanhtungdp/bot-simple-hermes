import { EventTypeSchema, Webhook } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { WebhookUrl } from '../url'
import { insertWebhook, newSigningSecret } from '../webhooks.repo'

export const createWebhook = defineOperation({
  name: 'webhooks.create',
  summary: 'Đăng ký webhook. Khóa ký chỉ hiện một lần',
  kind: 'mutation',
  input: z.object({
    name: z.string().trim().min(1).max(80),
    url: WebhookUrl,
    events: z.array(EventTypeSchema).min(1),
  }),
  output: z.object({ webhook: Webhook, secret: z.string() }),
  permission: 'webhooks.manage',
  http: { method: 'POST', path: '/v1/webhooks' },
  secretOutput: true,
  handler: async (ctx, input) => {
    const secret = newSigningSecret()
    const webhook = await insertWebhook(ctx.tx, {
      ...input,
      secret: ctx.services.secrets.seal(secret),
      createdBy: ctx.userId,
    })
    return { webhook, secret }
  },
})
