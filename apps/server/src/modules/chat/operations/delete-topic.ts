import { Id, OK, Ok } from '@simple/contracts'
import { messages, topics } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { getManagedTopic, notifyMembers } from '../topics.repo'

export const deleteTopic = defineOperation({
  name: 'chat.deleteTopic',
  summary: 'Xóa một topic cùng mọi tin và file trong đó. Không lấy lại được',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'DELETE', path: '/v1/topics/:id' },
  handler: async (ctx, { id }) => {
    const { conversationId, general } = await getManagedTopic(ctx, id)
    if (general) throw new AppError('bad_request', 'Không xóa được topic chung')
    const now = new Date()
    await ctx.tx.update(topics).set({ deletedAt: now }).where(eq(topics.id, id))
    // Tin hết hạn ngay lúc này, phần dọn tin tự xóa sẽ xóa hẳn nội dung và file.
    await ctx.tx
      .update(messages)
      .set({ expiresAt: now })
      .where(and(eq(messages.topicId, id), isNull(messages.erasedAt)))
    await notifyMembers(ctx.tx, conversationId)
    return OK
  },
})
