import { Id, OK, Ok, TopicIcon, TopicTitle } from '@simple/contracts'
import { topics } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { getTopicRoom } from '../channel.repo'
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
    task: z.boolean().optional().describe('Chuyển giữa Nhắn tin và Làm việc.'),
  }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'PATCH', path: '/v1/topics/:id' },
  handler: async (ctx, { id, ...change }) => {
    if (Object.values(change).every((value) => value === undefined)) {
      throw new AppError('bad_request', 'Chưa chọn gì để đổi')
    }
    const { conversationId, general } = await getManagedTopic(ctx, id)
    if (change.task) {
      const { agentId } = await getTopicRoom(ctx, conversationId)
      if (general || !agentId)
        throw new AppError('bad_request', 'Topic này không chuyển sang Làm việc được')
    }
    await ctx.tx.update(topics).set(change).where(eq(topics.id, id))
    await notifyMembers(ctx.tx, conversationId)
    return OK
  },
})
