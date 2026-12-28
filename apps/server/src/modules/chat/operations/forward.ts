import { Id, MAX_FORWARD_TARGETS, MAX_MESSAGE_LENGTH, Message } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { shareFiles } from '../../files'
import { resolveMentions } from '../channel.repo'
import { appendMessage } from '../chat.repo'
import { sourceOf } from '../forward-source'
import { postMessage } from '../post-message'
import { resolveTopic } from '../topics.repo'

export const forward = defineOperation({
  name: 'chat.forward',
  summary: 'Chuyển tiếp một tin nhắn hoặc một file sang các cuộc trò chuyện khác mình đang ở trong',
  kind: 'mutation',
  input: z.object({
    messageId: Id.optional().describe('Tin cần chuyển, cùng mọi file của tin đó.'),
    fileId: Id.optional().describe('Hoặc chỉ một file, từ tin nhắn hay từ mục Dữ liệu.'),
    conversationIds: z.array(Id).min(1).max(MAX_FORWARD_TARGETS).describe('Các nơi nhận.'),
    note: z
      .string()
      .trim()
      .max(MAX_MESSAGE_LENGTH)
      .default('')
      .describe('Lời nhắn gửi kèm, thành một tin ngay sau tin được chuyển.'),
    clientId: z
      .string()
      .min(1)
      .max(90)
      .optional()
      .describe('Mã do máy gửi tự đặt. Gửi lại cùng mã thì mỗi nơi chỉ nhận một lần.'),
  }),
  output: z.object({ messages: z.array(Message) }),
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/messages/forward' },
  mcp: { expose: true },
  emits: ['message.created'],
  handler: async (ctx, { messageId, fileId, conversationIds, note, clientId }) => {
    if (Boolean(messageId) === Boolean(fileId)) {
      throw new AppError('bad_request', 'Chọn một tin nhắn hoặc một file để chuyển tiếp')
    }
    const source = await sourceOf(ctx, { messageId, fileId })
    const sent: Message[] = []
    // Luôn khóa các nơi nhận theo cùng một thứ tự, để hai lần chuyển cùng lúc không chờ nhau mãi.
    for (const conversationId of [...new Set(conversationIds)].sort()) {
      await assertMember(ctx.tx, conversationId, ctx.userId)
      // Chữ của tin gốc không gọi ai ở nơi mới. Ở đây chỉ kiểm tra có được nhắn cho bot đó không.
      await resolveMentions(ctx.tx, { conversationId, userId: ctx.userId, text: '' })
      const { message, created } = await appendMessage(ctx.tx, {
        conversationId,
        topicId: await resolveTopic(ctx, conversationId, null),
        sender: { kind: 'user', id: ctx.userId, name: ctx.principal.name },
        text: source.text,
        forwardedFrom: source.from,
        fileIds: await shareFiles(ctx.tx, {
          fileIds: source.fileIds,
          conversationId,
          uploadedBy: ctx.userId,
        }),
        ...(clientId && { clientId }),
      })
      if (created) await ctx.emit('message.created', message)
      sent.push(message)
      if (!note) continue
      sent.push(
        await postMessage(ctx, {
          conversationId,
          text: note,
          replyToId: message.id,
          clientId: clientId && `${clientId}:note`,
        }),
      )
    }
    return { messages: sent }
  },
})
