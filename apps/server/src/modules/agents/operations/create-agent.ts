import { Agent, BotShape, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { checkEndpoint, endpointOf } from '../adapters'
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
    await checkEndpoint(server.kind, endpointOf(server, input.profile, ctx.services.secrets))
    return insertAgent(ctx.tx, input)
  },
})
