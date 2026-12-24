import { Id, MAX_CHANNEL_CHANGE, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import {
  addAgents,
  addMembers,
  assertChannelManager,
  findMembers,
  getChannel,
  removeAgents,
  removeMembers,
} from '../channel.repo'

const Ids = z.array(Id).max(MAX_CHANNEL_CHANGE).default([])

export const changeMembers = defineOperation({
  name: 'chat.changeMembers',
  summary: 'Thêm hoặc bớt người và bot trong kênh. Ai cũng thêm được và tự rời được',
  kind: 'mutation',
  input: z.object({ id: Id, addUsers: Ids, removeUsers: Ids, addAgents: Ids, removeAgents: Ids }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:id/members' },
  handler: async (ctx, input) => {
    const channel = await getChannel(ctx, input.id)
    const removesOthers = input.removeUsers.some((id) => id !== ctx.userId)
    if (removesOthers || input.removeAgents.length > 0) assertChannelManager(ctx, channel)

    await addMembers(ctx.tx, input.id, input.addUsers)
    await addAgents(ctx.tx, {
      conversationId: input.id,
      userId: ctx.userId,
      agentIds: input.addAgents,
    })
    // Người vừa bị bớt cũng phải thấy danh sách của mình đổi.
    const affected = await findMembers(ctx.tx, input.id)
    await removeMembers(ctx.tx, input.id, input.removeUsers)
    await removeAgents(ctx.tx, input.id, input.removeAgents)
    await notifyConversations(
      ctx.tx,
      affected.map((person) => person.id),
    )
    return OK
  },
})
