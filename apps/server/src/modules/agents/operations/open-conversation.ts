import { Conversation, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { openAgentConversation } from '../../chat'
import { getAgent } from '../agents.repo'

export const openConversation = defineOperation({
  name: 'agents.openConversation',
  summary: 'Mở cuộc nhắn riêng với một bot, có rồi thì trả về cuộc cũ',
  kind: 'mutation',
  input: z.object({ agentId: Id }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/agents/:agentId/conversation' },
  handler: async (ctx, { agentId }) => {
    const agent = await getAgent(ctx.tx, agentId)
    return openAgentConversation(ctx.tx, { agentId, title: agent.name, userId: ctx.userId })
  },
})
