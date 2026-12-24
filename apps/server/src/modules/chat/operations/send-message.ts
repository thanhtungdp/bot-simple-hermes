import { Id, MAX_FILES_PER_MESSAGE, MAX_MESSAGE_LENGTH, Message } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { assertThread, resolveMentions } from '../channel.repo'
import { appendMessage } from '../chat.repo'
import { assertQuotable } from '../quotes.repo'
import { resolveTopic } from '../topics.repo'

export const sendMessage = defineOperation({
  name: 'chat.sendMessage',
  summary: 'Gửi tin nhắn. Trong kênh nhóm, viết @Tên để gọi một người hoặc giao việc cho một bot',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    text: z.string().trim().max(MAX_MESSAGE_LENGTH).default(''),
    fileIds: z
      .array(Id)
      .max(MAX_FILES_PER_MESSAGE)
      .default([])
      .describe('Các file đã tải lên cuộc trò chuyện này'),
    threadId: Id.nullable().default(null).describe('Trả lời vào luồng của tin này.'),
    topicId: Id.nullable()
      .default(null)
      .describe('Nhắn vào topic này của kênh. Trả lời trong luồng thì không cần.'),
    replyToId: Id.nullable().default(null).describe('Trích dẫn tin này.'),
    spoken: z.boolean().default(false).describe('Nói trong cuộc gọi, để bot trả lời ngắn gọn.'),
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
    const { conversationId, threadId, replyToId } = input
    const wanted = threadId ? await assertThread(ctx.tx, conversationId, threadId) : input.topicId
    const topicId = await resolveTopic(ctx, conversationId, wanted)
    if (replyToId) await assertQuotable(ctx.tx, conversationId, replyToId)
    const mentions = await resolveMentions(ctx.tx, { ...input, userId: ctx.userId })
    const { message, created } = await appendMessage(ctx.tx, {
      ...input,
      topicId,
      mentions,
      sender: { kind: 'user', id: ctx.userId, name: ctx.principal.name },
    })
    if (created) await ctx.emit('message.created', message)
    return message
  },
})
