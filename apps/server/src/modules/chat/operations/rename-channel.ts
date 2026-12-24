import { ChannelTitle, Conversation, Id } from '@simple/contracts'
import { conversations } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { assertChannelManager, findMembers, getChannel } from '../channel.repo'
import { getConversation } from '../conversations.repo'

export const renameChannel = defineOperation({
  name: 'chat.renameChannel',
  summary: 'Đổi tên kênh nhóm',
  kind: 'mutation',
  input: z.object({ id: Id, title: ChannelTitle }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'PATCH', path: '/v1/conversations/:id' },
  handler: async (ctx, { id, title }) => {
    assertChannelManager(ctx, await getChannel(ctx, id))
    await ctx.tx.update(conversations).set({ title }).where(eq(conversations.id, id))
    const people = await findMembers(ctx.tx, id)
    await notifyConversations(
      ctx.tx,
      people.map((person) => person.id),
    )
    return getConversation(ctx.tx, ctx.userId, id)
  },
})
