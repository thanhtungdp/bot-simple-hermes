import { AgentProfile, AgentServer } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { signInServer } from '../adapters'
import { insertServer } from '../agents.repo'
import { kindOf, ServerLogin, ServerUrl } from '../server-login'

export const connectServer = defineOperation({
  name: 'agents.connectServer',
  summary: 'Nối một máy chủ bot. Thử kết nối trước khi lưu, không lưu mật khẩu',
  kind: 'mutation',
  input: z.object({
    name: z.string().trim().min(1).max(80),
    baseUrl: ServerUrl,
    login: ServerLogin,
    maxConcurrentRuns: z.number().int().min(1).max(200).default(10),
  }),
  output: z.object({ server: AgentServer, profiles: z.array(AgentProfile) }),
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agent-servers' },
  // Dữ liệu gửi lên có mật khẩu hoặc khóa nên không lưu lại lời gọi này để phát lại.
  secretOutput: true,
  handler: async (ctx, { login, ...input }) => {
    const kind = kindOf(login)
    const { credential, profiles } = await signInServer(kind, input.baseUrl, login)
    const server = await insertServer(ctx.tx, {
      ...input,
      kind,
      credential: ctx.services.secrets.seal(credential),
    })
    return { server, profiles }
  },
})
