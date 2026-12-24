import { AgentServer } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findServers } from '../agents.repo'

export const listServers = defineOperation({
  name: 'agents.listServers',
  summary: 'Các máy chủ bot đã nối',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(AgentServer) }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agent-servers' },
  handler: async (ctx) => ({ items: await findServers(ctx.tx) }),
})
