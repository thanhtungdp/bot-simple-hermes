import { AgentProfile, AgentServer, Id, MachineAgentKind } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { getMachine, isOnline } from '../../machines'
import { checkServer, endpointOf } from '../adapters'
import { findServerOfMachine, getServer, insertServer, toServer } from '../agents.repo'

export const connectMachine = defineOperation({
  name: 'agents.connectMachine',
  summary: 'Dùng agent có sẵn trên một máy đã thêm. Gọi lại thì trả về đúng máy chủ bot đã có',
  kind: 'mutation',
  input: z.object({
    machineId: Id,
    kind: MachineAgentKind.default('hermes'),
    maxConcurrentRuns: z.number().int().min(1).max(200).default(10),
  }),
  output: z.object({ server: AgentServer, profiles: z.array(AgentProfile) }),
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/machines/:machineId/agent-servers' },
  handler: async (ctx, { machineId, kind, maxConcurrentRuns }) => {
    const machine = await getMachine(ctx.tx, machineId)
    if (!isOnline(machine)) throw new AppError('conflict', 'Máy đang tắt')
    const agent = machine.agents.find((item) => item.kind === kind)
    if (!agent) throw new AppError('conflict', 'Chưa thấy agent này trên máy')
    if (agent.problem) throw new AppError('conflict', 'Agent trên máy cần được cập nhật trước')
    const row =
      (await findServerOfMachine(ctx.tx, machineId, kind)) ??
      (await getServer(
        ctx.tx,
        (
          await insertServer(ctx.tx, {
            kind,
            name: machine.name,
            baseUrl: '',
            machineId,
            credential: '',
            maxConcurrentRuns,
          })
        ).id,
      ))
    const { profiles } = await checkServer(kind, endpointOf(row, null, ctx.services))
    return { server: toServer(row, machine), profiles }
  },
})
