import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { markRead as setRead } from '../conversations.repo'
import { getTopic, saveTopicState } from '../topics.repo'

export const markRead = defineOperation({
  name: 'chat.markRead',
  summary: 'Đánh dấu đã đọc tới một số thứ tự',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    seq: z.number().int().min(0),
    topicId: Id.optional().describe('Chỉ đánh dấu một topic của kênh. Kênh có topic thì phải kèm.'),
  }),
  output: Ok,
  permission: 'chat.read',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/read' },
  handler: async (ctx, input) => {
    const { topicId, conversationId, seq } = input
    if (topicId) {
      await assertMember(ctx.tx, conversationId, ctx.userId)
      const topic = await getTopic(ctx.tx, topicId)
      if (topic.conversationId !== conversationId) throw notFound('topic')
      await saveTopicState(ctx.tx, { topicId, userId: ctx.userId }, { seq })
      return OK
    }
    await setRead(ctx.tx, { ...input, userId: ctx.userId })
    return OK
  },
})
