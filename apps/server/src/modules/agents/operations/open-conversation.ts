import { Conversation, Id } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { usableAgents } from '../../../platform/agent-access'
import { openAgentConversation } from '../../chat'

export const openConversation = defineOperation({
  name: 'agents.openConversation',
  summary: 'Mở cuộc nhắn riêng với một bot, có rồi thì trả về cuộc cũ',
  kind: 'mutation',
  input: z.object({ agentId: Id }),
  output: Conversation,
  permission: 'agents.use',
  http: { method: 'POST', path: '/v1/agents/:agentId/conversation' },
  handler: async (ctx, { agentId }) => {
    const agent = (await usableAgents(ctx.tx, ctx.userId)).find(({ id }) => id === agentId)
    if (!agent) throw notFound('bot')
    return openAgentConversation(ctx.tx, { agentId, title: agent.name, userId: ctx.userId })
  },
})
