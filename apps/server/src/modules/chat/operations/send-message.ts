import { Id, Message, MessageText } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { appendMessage, assertMember } from '../chat.repo'

export const sendMessage = defineOperation({
  name: 'chat.sendMessage',
  summary: 'Gửi tin nhắn vào một cuộc trò chuyện',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    text: MessageText,
    clientId: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe('Mã do máy gửi tự đặt. Gửi lại cùng mã thì chỉ có một tin.'),
  }),
  output: Message,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/messages' },
  mcp: { expose: true },
  emits: ['message.created'],
  handler: async (ctx, input) => {
    await assertMember(ctx.tx, input.conversationId, ctx.userId)
    const { message, created } = await appendMessage(ctx.tx, {
      ...input,
      sender: { kind: 'user', id: ctx.userId, name: ctx.principal.name },
    })
    if (created) await ctx.emit('message.created', message)
    return message
  },
})
