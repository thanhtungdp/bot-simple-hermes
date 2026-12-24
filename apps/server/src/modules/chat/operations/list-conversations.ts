import { Conversation } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findConversations } from '../conversations.repo'

export const listConversations = defineOperation({
  name: 'chat.listConversations',
  summary: 'Danh sách cuộc trò chuyện đang tham gia',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Conversation) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations' },
  mcp: { expose: true },
  handler: async (ctx) => ({ items: await findConversations(ctx.tx, ctx.userId) }),
})
