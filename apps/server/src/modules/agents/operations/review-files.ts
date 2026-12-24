import { Id, Message } from '@simple/contracts'
import { conversations } from '@simple/db'
import { createTranslator } from '@simple/i18n'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { appendMessage } from '../../chat'
import { findActiveUser } from '../../users'
import { assertDecider } from '../approvals.repo'
import { closeReview, findReview } from '../reviews.repo'

export const reviewFiles = defineOperation({
  name: 'agents.reviewFiles',
  summary: 'Duyệt file bot làm ra, hoặc trả lại kèm chỗ cần sửa. Bot nhận được và làm tiếp ngay',
  kind: 'mutation',
  input: z.object({
    messageId: Id,
    approve: z.boolean(),
    note: z.string().trim().max(2000).default('').describe('Bắt buộc khi trả lại'),
  }),
  output: Message,
  // Ai được duyệt còn tùy bot và người giao việc, `assertDecider` kiểm tra.
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/messages/:messageId/review' },
  emits: ['files.reviewed', 'message.created'],
  handler: async (ctx, { messageId, approve, note }) => {
    const { tx, userId, emit } = ctx
    const found = await findReview(tx, messageId)
    if (!found) throw notFound('tin nhắn')
    const { run, agent } = found
    await assertDecider(ctx, run, agent.approver === 'managers')
    if (!approve && !note) throw new AppError('bad_request', 'Viết chỗ cần sửa để bot biết')
    const user = await findActiveUser(tx, userId)
    if (!user) throw notFound('người dùng')

    const message = await closeReview(tx, messageId, { approve, by: user.name })
    const { conversationId, threadId, topicId, files } = message
    const [room] = await tx
      .select({ kind: conversations.kind })
      .from(conversations)
      .where(eq(conversations.id, conversationId))
    const names = files.map(({ name }) => name).join(', ')
    const words = createTranslator(user.locale)(
      approve ? 'review.approvedText' : 'review.returnedText',
      {
        files: names,
      },
    )
    const text = note ? `${words} ${note}` : words
    const inChannel = room?.kind === 'channel'
    const reply = await appendMessage(tx, {
      conversationId,
      threadId,
      topicId,
      sender: { kind: 'user', id: user.id, name: user.name },
      text: inChannel ? `@${agent.name} ${text}` : text,
      mentions: inChannel ? [{ kind: 'agent', id: agent.id, name: agent.name }] : [],
    })
    await emit('message.created', reply.message)
    await emit('files.reviewed', {
      messageId,
      conversationId,
      agentId: agent.id,
      approved: approve,
      decidedBy: userId,
    })
    await notifyLive(tx, { type: 'review', conversationId, messageId })
    await notifyLive(tx, { type: 'approvals' })
    return message
  },
})
