import { Agent } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { usableAgents } from '../../../platform/agent-access'
import { findAgents } from '../agents.repo'

export const listAgents = defineOperation({
  name: 'agents.list',
  summary: 'Danh sách bot bạn được dùng. Người quản lý bot thấy cả bot đang tắt',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Agent) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/agents' },
  mcp: { expose: true },
  handler: async (ctx) => ({
    items: ctx.principal.permissions.has('agents.manage')
      ? await findAgents(ctx.tx)
      : await usableAgents(ctx.tx, ctx.userId),
  }),
})
