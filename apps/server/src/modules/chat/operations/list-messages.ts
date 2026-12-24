import { Id, Message } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findMessages } from '../chat.repo'

export const listMessages = defineOperation({
  name: 'chat.listMessages',
  summary: 'Đọc tin nhắn. Dùng afterSeq để lấy phần mới, beforeSeq để xem tin cũ hơn',
  kind: 'query',
  input: z.object({
    conversationId: Id,
    afterSeq: z.coerce.number().int().min(0).optional(),
    beforeSeq: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
  output: z.object({ items: z.array(Message) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/messages' },
  mcp: { expose: true },
  handler: async (ctx, input) => {
    await assertMember(ctx.tx, input.conversationId, ctx.userId)
    return { items: await findMessages(ctx.tx, input) }
  },
})
