import { AgentProfile, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { checkServer, endpointOf } from '../adapters'
import { getServer } from '../agents.repo'

export const listProfiles = defineOperation({
  name: 'agents.listProfiles',
  summary: 'Hỏi máy chủ bot xem đang có những bot nào',
  kind: 'query',
  input: z.object({ id: Id }),
  output: z.object({ items: z.array(AgentProfile) }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agent-servers/:id/profiles' },
  handler: async (ctx, { id }) => {
    const server = await getServer(ctx.tx, id)
    const { profiles } = await checkServer(server.kind, endpointOf(server, null, ctx.services))
    return { items: profiles }
  },
})
