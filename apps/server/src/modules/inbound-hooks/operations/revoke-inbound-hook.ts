import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findActiveHook, markHookRevoked } from '../inbound-hooks.repo'

export const revokeInboundHook = defineOperation({
  name: 'inboundHooks.revoke',
  summary: 'Thu hồi link nhận webhook, có hiệu lực ngay',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'webhooks.manage',
  http: { method: 'DELETE', path: '/v1/inbound-hooks/:id' },
  handler: async (ctx, { id }) => {
    const hook = await findActiveHook(ctx.tx, { id })
    if (!hook) throw notFound('link nhận webhook')
    await assertMember(ctx.tx, hook.conversationId, ctx.userId)
    await markHookRevoked(ctx.tx, id)
    return OK
  },
})
