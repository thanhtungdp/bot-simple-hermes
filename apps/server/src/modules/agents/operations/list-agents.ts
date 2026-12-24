import { Agent } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findAgents } from '../agents.repo'

export const listAgents = defineOperation({
  name: 'agents.list',
  summary: 'Danh sách bot',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Agent) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/agents' },
  mcp: { expose: true },
  handler: async (ctx) => ({ items: await findAgents(ctx.tx) }),
})
