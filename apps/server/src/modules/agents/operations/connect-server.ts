import { AgentServer } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { checkEndpoint } from '../adapters'
import { insertServer } from '../agents.repo'

export const connectServer = defineOperation({
  name: 'agents.connectServer',
  summary: 'Nối một máy chủ bot. Thử kết nối trước khi lưu',
  kind: 'mutation',
  input: z.object({
    kind: z.enum(['hermes']).default('hermes'),
    name: z.string().trim().min(1).max(80),
    baseUrl: z.url({ protocol: /^https?$/ }).max(500),
    apiKey: z.string().trim().min(1).max(500),
    maxConcurrentRuns: z.number().int().min(1).max(200).default(10),
  }),
  output: z.object({ server: AgentServer, model: z.string().nullable() }),
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agent-servers' },
  // Khóa API nằm trong dữ liệu gửi lên nên không lưu lại lời gọi này để phát lại.
  secretOutput: true,
  handler: async (ctx, input) => {
    const { model } = await checkEndpoint(input.kind, { ...input, profile: null })
    const server = await insertServer(ctx.tx, {
      ...input,
      apiKey: ctx.services.secrets.seal(input.apiKey),
    })
    return { server, model }
  },
})
