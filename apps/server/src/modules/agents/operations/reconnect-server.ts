import { AgentProfile, AgentServer, Id } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { signInServer } from '../adapters'
import { getServer, updateCredential } from '../agents.repo'
import { kindOf, ServerLogin } from '../server-login'

export const reconnectServer = defineOperation({
  name: 'agents.reconnectServer',
  summary: 'Đăng nhập lại máy chủ bot khi phiên cũ đã hết hoặc đã đổi mật khẩu',
  kind: 'mutation',
  input: z.object({ id: Id, login: ServerLogin }),
  output: z.object({ server: AgentServer, profiles: z.array(AgentProfile) }),
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agent-servers/:id/reconnect' },
  secretOutput: true,
  handler: async (ctx, { id, login }) => {
    const { kind, baseUrl, machineId } = await getServer(ctx.tx, id)
    if (machineId) {
      throw new AppError('bad_request', 'Máy này tự đăng nhập, không cần mật khẩu')
    }
    if (kindOf(login) !== kind) {
      throw new AppError('bad_request', 'Cách đăng nhập không khớp với máy chủ này')
    }
    const { credential, profiles } = await signInServer(kind, baseUrl, login)
    const server = await updateCredential(ctx.tx, id, ctx.services.secrets.seal(credential))
    return { server, profiles }
  },
})
