import { ChannelTitle, Conversation, Id, MAX_CHANNEL_CHANGE } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { insertChannel } from '../conversations.repo'

export const createConversation = defineOperation({
  name: 'chat.createConversation',
  summary: 'Tạo kênh nhóm với nhiều người và nhiều bot',
  kind: 'mutation',
  input: z.object({
    title: ChannelTitle,
    memberIds: z.array(Id).max(MAX_CHANNEL_CHANGE).default([]),
    agentIds: z.array(Id).max(MAX_CHANNEL_CHANGE).default([]),
  }),
  output: Conversation,
  permission: 'channels.create',
  http: { method: 'POST', path: '/v1/conversations' },
  emits: ['conversation.created'],
  handler: async (ctx, input) => {
    const conversation = await insertChannel(ctx.tx, { ...input, userId: ctx.userId })
    await notifyConversations(ctx.tx, [ctx.userId, ...input.memberIds])
    await ctx.emit('conversation.created', {
      conversationId: conversation.id,
      title: conversation.title,
    })
    return conversation
  },
})
