import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { endpointOf, explain, profilesOf } from '../adapters'
import { Instructions } from '../agent-fields'
import { getAgent, getServer } from '../agents.repo'

async function profileOf({ tx, services }: OperationContext, agentId: string) {
  const { serverId, profile } = await getAgent(tx, agentId)
  const server = await getServer(tx, serverId)
  return { profiles: profilesOf(server.kind), endpoint: endpointOf(server, profile, services) }
}

export const getInstructions = defineOperation({
  name: 'agents.getInstructions',
  summary: 'Đọc lời dặn cách làm việc của bot',
  kind: 'query',
  input: z.object({ id: Id }),
  output: z.object({ instructions: z.string() }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/instructions' },
  handler: async (ctx, { id }) => {
    const { profiles, endpoint } = await profileOf(ctx, id)
    return { instructions: await explain(() => profiles.instructions(endpoint)) }
  },
})

export const setInstructions = defineOperation({
  name: 'agents.setInstructions',
  summary: 'Sửa lời dặn cách làm việc. Mọi bot dùng chung profile đều đổi theo',
  kind: 'mutation',
  input: z.object({ id: Id, instructions: Instructions }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'PATCH', path: '/v1/agents/:id/instructions' },
  handler: async (ctx, { id, instructions }) => {
    const { profiles, endpoint } = await profileOf(ctx, id)
    await explain(() => profiles.setInstructions(endpoint, instructions))
    return OK
  },
})
