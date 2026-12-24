import { Conversation, Id, MessageTtl } from '@simple/contracts'
import { conversations } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { assertChannelManager, findMembers } from '../channel.repo'
import { getConversation } from '../conversations.repo'

export const setMessageTtl = defineOperation({
  name: 'chat.setMessageTtl',
  summary: 'Cho tin mới tự xóa sau một thời gian. Tin đã gửi trước đó giữ nguyên',
  kind: 'mutation',
  input: z.object({ id: Id, ttlHours: MessageTtl.nullable() }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:id/ttl' },
  handler: async (ctx, { id, ttlHours }) => {
    const conversation = await getConversation(ctx.tx, ctx.userId, id)
    // Hai người nhắn riêng thì ai cũng hẹn được.
    if (!conversation.peer) assertChannelManager(ctx, conversation)
    await ctx.tx.update(conversations).set({ ttlHours }).where(eq(conversations.id, id))
    const people = await findMembers(ctx.tx, id)
    await notifyConversations(
      ctx.tx,
      people.map((person) => person.id),
    )
    return { ...conversation, ttlHours }
  },
})
