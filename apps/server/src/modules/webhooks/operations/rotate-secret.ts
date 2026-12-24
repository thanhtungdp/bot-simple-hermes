import { Id, Timestamp } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { getWebhook, newSigningSecret, patchWebhook } from '../webhooks.repo'

const OVERLAP_MS = 24 * 3_600_000

export const rotateSecret = defineOperation({
  name: 'webhooks.rotateSecret',
  summary: 'Đổi khóa ký. Khóa cũ còn dùng được 24 giờ để bên nhận kịp thay',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: z.object({ secret: z.string(), previousSecretExpiresAt: Timestamp }),
  permission: 'webhooks.manage',
  http: { method: 'POST', path: '/v1/webhooks/:id/rotate-secret' },
  secretOutput: true,
  handler: async (ctx, { id }) => {
    const current = await getWebhook(ctx.tx, id)
    const secret = newSigningSecret()
    const previousSecretExpiresAt = new Date(Date.now() + OVERLAP_MS)
    await patchWebhook(ctx.tx, id, {
      secret: ctx.services.secrets.seal(secret),
      previousSecret: current.secret,
      previousSecretExpiresAt,
    })
    return { secret, previousSecretExpiresAt: previousSecretExpiresAt.toISOString() }
  },
})
