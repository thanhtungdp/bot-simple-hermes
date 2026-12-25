import { ChannelLook, ChannelTitle, Conversation, Id, InlineImage } from '@simple/contracts'
import { conversations } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { replaceAvatar } from '../../../platform/avatars'
import { notifyConversations } from '../../../platform/live'
import { assertChannelManager, findMembers, getChannel } from '../channel.repo'
import { getConversation } from '../conversations.repo'

export const renameChannel = defineOperation({
  name: 'chat.renameChannel',
  summary: 'Đổi tên, ảnh đại diện, icon và màu của kênh nhóm',
  kind: 'mutation',
  input: z.object({
    id: Id,
    title: ChannelTitle.optional(),
    look: ChannelLook.nullable().optional().describe('Gửi null để về hình mặc định'),
    avatar: InlineImage.nullable().optional().describe('Ảnh đại diện, gửi null để bỏ ảnh'),
  }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'PATCH', path: '/v1/conversations/:id' },
  handler: async (ctx, { id, title, look, avatar }) => {
    const channel = await getChannel(ctx, id)
    assertChannelManager(ctx, channel)
    if (title === undefined && look === undefined && avatar === undefined) {
      throw new AppError('bad_request', 'Chưa có gì để đổi')
    }
    await replaceAvatar(ctx.services.storage, { from: channel.avatar, to: avatar }, (saved) =>
      ctx.tx
        .update(conversations)
        .set({ title, look, avatar: saved })
        .where(eq(conversations.id, id)),
    )
    const people = await findMembers(ctx.tx, id)
    await notifyConversations(
      ctx.tx,
      people.map((person) => person.id),
    )
    return getConversation(ctx.tx, ctx.userId, id)
  },
})
