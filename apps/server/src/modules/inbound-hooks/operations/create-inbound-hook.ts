import { Id, InboundHook } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { insertHook } from '../inbound-hooks.repo'

export const createInboundHook = defineOperation({
  name: 'inboundHooks.create',
  summary: 'Tạo link để phần mềm khác đẩy tin vào cuộc trò chuyện. Link chỉ hiện một lần',
  kind: 'mutation',
  input: z.object({ conversationId: Id, name: z.string().trim().min(1).max(80) }),
  output: z.object({ hook: InboundHook, url: z.string() }),
  permission: 'webhooks.manage',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/inbound-hooks' },
  secretOutput: true,
  handler: async (ctx, input) => {
    await assertMember(ctx.tx, input.conversationId, ctx.userId)
    const { hook, token } = await insertHook(ctx.tx, { ...input, createdBy: ctx.userId })
    return { hook, url: new URL(`/hooks/in/${token}`, ctx.services.config.PUBLIC_URL).href }
  },
})
