import { Conversation } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { insertConversation } from '../conversations.repo'

export const createConversation = defineOperation({
  name: 'chat.createConversation',
  summary: 'Tạo cuộc trò chuyện mới',
  kind: 'mutation',
  input: z.object({ title: z.string().trim().min(1).max(120) }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations' },
  emits: ['conversation.created'],
  handler: async (ctx, input) => {
    const conversation = await insertConversation(ctx.tx, { ...input, userId: ctx.userId })
    await ctx.emit('conversation.created', {
      conversationId: conversation.id,
      title: conversation.title,
    })
    return conversation
  },
})
