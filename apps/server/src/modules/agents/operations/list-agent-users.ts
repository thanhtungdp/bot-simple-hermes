import { Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findAgentUsers } from '../agents.repo'

export const listAgentUsers = defineOperation({
  name: 'agents.listUsers',
  summary: 'Những người được chọn để dùng một bot giới hạn',
  kind: 'query',
  input: z.object({ id: Id }),
  output: z.object({ userIds: z.array(Id) }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/users' },
  handler: async (ctx, { id }) => ({ userIds: await findAgentUsers(ctx.tx, id) }),
})
