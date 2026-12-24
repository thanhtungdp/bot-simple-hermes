import { Id, OK, Ok, TopicIcon, TopicTitle } from '@simple/contracts'
import { topics } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { getManagedTopic, notifyMembers } from '../topics.repo'

export const updateTopic = defineOperation({
  name: 'chat.updateTopic',
  summary: 'Đổi tên, biểu tượng, ghim hoặc đóng một topic. Người mở topic và quản lý kênh làm được',
  kind: 'mutation',
  input: z.object({
    id: Id,
    title: TopicTitle.optional(),
    icon: TopicIcon.optional(),
    pinned: z.boolean().optional(),
    closed: z.boolean().optional(),
  }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'PATCH', path: '/v1/topics/:id' },
  handler: async (ctx, { id, ...change }) => {
    if (Object.values(change).every((value) => value === undefined)) {
      throw new AppError('bad_request', 'Chưa chọn gì để đổi')
    }
    const { conversationId } = await getManagedTopic(ctx, id)
    await ctx.tx.update(topics).set(change).where(eq(topics.id, id))
    await notifyMembers(ctx.tx, conversationId)
    return OK
  },
})
