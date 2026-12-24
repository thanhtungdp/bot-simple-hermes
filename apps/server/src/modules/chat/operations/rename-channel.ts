import { ChannelLook, ChannelTitle, Conversation, Id } from '@simple/contracts'
import { conversations } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { assertChannelManager, findMembers, getChannel } from '../channel.repo'
import { getConversation } from '../conversations.repo'

export const renameChannel = defineOperation({
  name: 'chat.renameChannel',
  summary: 'Đổi tên, icon và màu của kênh nhóm',
  kind: 'mutation',
  input: z.object({
    id: Id,
    title: ChannelTitle.optional(),
    look: ChannelLook.nullable().optional().describe('Gửi null để về hình mặc định'),
  }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'PATCH', path: '/v1/conversations/:id' },
  handler: async (ctx, { id, title, look }) => {
    assertChannelManager(ctx, await getChannel(ctx, id))
    if (title === undefined && look === undefined) {
      throw new AppError('bad_request', 'Chưa có gì để đổi')
    }
    await ctx.tx.update(conversations).set({ title, look }).where(eq(conversations.id, id))
    const people = await findMembers(ctx.tx, id)
    await notifyConversations(
      ctx.tx,
      people.map((person) => person.id),
    )
    return getConversation(ctx.tx, ctx.userId, id)
  },
})
