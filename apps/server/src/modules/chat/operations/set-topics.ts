import { Conversation, Id } from '@simple/contracts'
import { conversations, members, topics, users } from '@simple/db'
import { createTranslator } from '@simple/i18n'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { assertChannelManager, getTopicRoom } from '../channel.repo'
import { getConversation } from '../conversations.repo'
import { hasTasks, insertTopic, notifyMembers } from '../topics.repo'

export const setTopics = defineOperation({
  name: 'chat.setTopics',
  summary:
    'Bật hoặc tắt chia topic trong kênh hoặc cuộc nhắn riêng với bot. Tắt thì mọi tin nằm chung một luồng, không mất tin',
  kind: 'mutation',
  input: z.object({ id: Id, enabled: z.boolean() }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:id/topics-enabled' },
  handler: async (ctx, { id, enabled }) => {
    const { tx, userId } = ctx
    const channel = await getTopicRoom(ctx, id)
    assertChannelManager(ctx, channel)
    // Gộp lại thì tin của mọi thread sẽ tràn vào Nhắn tin.
    if (!enabled && (await hasTasks(tx, id)))
      throw new AppError('bad_request', 'Đang có thread ở Làm việc nên chưa tắt topic được')
    if (channel.topicsEnabled !== enabled) {
      await tx.update(conversations).set({ topicsEnabled: enabled }).where(eq(conversations.id, id))
      const [general] = await tx
        .select({ id: topics.id })
        .from(topics)
        .where(and(eq(topics.conversationId, id), topics.general))
      if (enabled && !general) {
        const [user] = await tx
          .select({ locale: users.locale })
          .from(users)
          .where(eq(users.id, userId))
        await insertTopic(tx, {
          conversationId: id,
          title: createTranslator(user?.locale ?? 'vi')('topic.general'),
          icon: '💬',
          general: true,
          lastSeq: channel.lastSeq,
          createdBy: userId,
        })
      }
      // Lúc chia topic, chỗ đã đọc ghi theo từng topic. Gộp lại thì coi như đã đọc hết.
      if (!enabled) {
        await tx
          .update(members)
          .set({ lastReadSeq: channel.lastSeq })
          .where(eq(members.conversationId, id))
      }
      await notifyMembers(tx, id)
    }
    return getConversation(tx, userId, id)
  },
})
