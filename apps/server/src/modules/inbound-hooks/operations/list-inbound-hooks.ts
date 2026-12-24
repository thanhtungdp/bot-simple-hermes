import { Id, InboundHook } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findHooks } from '../inbound-hooks.repo'

export const listInboundHooks = defineOperation({
  name: 'inboundHooks.list',
  summary: 'Các link nhận webhook của một cuộc trò chuyện',
  kind: 'query',
  input: z.object({ conversationId: Id }),
  output: z.object({ items: z.array(InboundHook) }),
  permission: 'webhooks.manage',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/inbound-hooks' },
  handler: async (ctx, { conversationId }) => {
    await assertMember(ctx.tx, conversationId, ctx.userId)
    return { items: await findHooks(ctx.tx, conversationId) }
  },
})
