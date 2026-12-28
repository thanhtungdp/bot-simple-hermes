import { Id, Topic, TopicIcon, TopicTitle } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { getTopicRoom } from '../channel.repo'
import { insertTopic, notifyMembers } from '../topics.repo'

export const createTopic = defineOperation({
  name: 'chat.createTopic',
  summary: 'Mở một topic mới trong kênh, hoặc cuộc nhắn riêng với bot, đã bật topic',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    title: TopicTitle,
    icon: TopicIcon.default('💬'),
    task: z.boolean().default(false).describe('Mở thành thread của chế độ Làm việc.'),
  }),
  output: Topic,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/topics' },
  mcp: { expose: true },
  emits: ['topic.created'],
  handler: async (ctx, input) => {
    const channel = await getTopicRoom(ctx, input.conversationId)
    if (!channel.topicsEnabled)
      throw new AppError('bad_request', 'Cuộc trò chuyện này chưa bật topic')
    if (input.task && !channel.agentId)
      throw new AppError('bad_request', 'Chỉ cuộc nhắn riêng với bot mới có thread làm việc')
    const topic = await insertTopic(ctx.tx, {
      ...input,
      createdBy: ctx.userId,
      // Topic vừa mở nằm trên đầu dù chưa có tin.
      lastSeq: channel.lastSeq,
    })
    await ctx.emit('topic.created', {
      conversationId: channel.id,
      topicId: topic.id,
      title: topic.title,
    })
    await notifyMembers(ctx.tx, channel.id)
    return topic
  },
})
