import { Id, MAX_FILES_PER_MESSAGE, MAX_MESSAGE_LENGTH, Message } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { appendMessage } from '../chat.repo'

export const sendMessage = defineOperation({
  name: 'chat.sendMessage',
  summary: 'Gửi tin nhắn vào một cuộc trò chuyện',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    text: z.string().trim().max(MAX_MESSAGE_LENGTH).default(''),
    fileIds: z
      .array(Id)
      .max(MAX_FILES_PER_MESSAGE)
      .default([])
      .describe('Các file đã tải lên cuộc trò chuyện này'),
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
    if (!input.text && input.fileIds.length === 0) {
      throw new AppError('bad_request', 'Tin nhắn cần có chữ hoặc file')
    }
    await assertMember(ctx.tx, input.conversationId, ctx.userId)
    const { message, created } = await appendMessage(ctx.tx, {
      ...input,
      sender: { kind: 'user', id: ctx.userId, name: ctx.principal.name },
    })
    if (created) await ctx.emit('message.created', message)
    return message
  },
})
