import { Agent, BotShape, Id } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { checkServer, endpointOf } from '../adapters'
import { getServer, insertAgent } from '../agents.repo'

export const createAgent = defineOperation({
  name: 'agents.create',
  summary: 'Tạo bot từ một profile trên máy chủ. Bỏ trống profile thì dùng bot mặc định',
  kind: 'mutation',
  input: z.object({
    serverId: Id,
    profile: z
      .string()
      .regex(/^[\w-]{1,64}$/, 'Tên profile chỉ gồm chữ, số, gạch ngang và gạch dưới')
      .nullable()
      .default(null),
    name: z.string().trim().min(1).max(60),
    role: z.string().trim().max(120).default(''),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    shape: BotShape,
  }),
  output: Agent,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents' },
  handler: async (ctx, input) => {
    const server = await getServer(ctx.tx, input.serverId)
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
