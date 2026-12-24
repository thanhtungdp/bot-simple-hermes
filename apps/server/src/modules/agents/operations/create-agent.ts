import { Agent, Id } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { checkServer, endpointOf, explain, profilesOf } from '../adapters'
import { AgentProfileFields, Instructions } from '../agent-fields'
import { getServer, insertAgent } from '../agents.repo'

export const createAgent = defineOperation({
  name: 'agents.create',
  summary:
    'Tạo bot từ một profile có sẵn, hoặc tạo luôn profile mới cho nó. Bỏ trống cả hai thì dùng bot mặc định',
  kind: 'mutation',
  input: z.object({
    serverId: Id,
    profile: z
      .string()
      .regex(/^[\w-]{1,64}$/, 'Tên profile chỉ gồm chữ, số, gạch ngang và gạch dưới')
      .nullable()
      .default(null),
    newProfile: z
      .object({ instructions: Instructions.default('') })
      .optional()
      .describe('Có phần này thì tạo một profile mới trên máy chủ bot, không dùng `profile`.'),
    ...AgentProfileFields,
    role: AgentProfileFields.role.default(''),
    reviewFiles: AgentProfileFields.reviewFiles.default(false),
    busyMode: AgentProfileFields.busyMode.default('queue'),
    memory: AgentProfileFields.memory.default('thread'),
    startReaction: AgentProfileFields.startReaction.default('❤️'),
    doneReaction: AgentProfileFields.doneReaction.default('👍'),
  }),
  output: Agent,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents' },
  handler: async (ctx, { newProfile, ...input }) => {
    const server = await getServer(ctx.tx, input.serverId)
    if (newProfile) {
      const profiles = profilesOf(server.kind)
      const { name, role } = input
      const profile = await explain(() =>
        profiles.create(endpointOf(server, null, ctx.services), {
          name,
          description: role,
          instructions: newProfile.instructions,
        }),
      )
      return insertAgent(ctx.tx, { ...input, profile })
    }
    const { profiles } = await checkServer(
      server.kind,
      endpointOf(server, input.profile, ctx.services),
    )
    // Đường API server không liệt kê được profile, adapter đã thử thẳng profile đó khi kết nối.
    if (server.kind === 'hermes' && !profiles.some(({ id }) => id === input.profile)) {
      throw new AppError('bad_request', 'Máy chủ không có profile này')
    }
    return insertAgent(ctx.tx, input)
  },
})
