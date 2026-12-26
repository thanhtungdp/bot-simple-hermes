import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { explain, toolsOf } from '../../agents'
import { findToken } from '../bot-api.repo'

const path = '/v1/agents/:agentId/data-tools'
const permission = 'agents.manage'
const input = z.object({ agentId: Id })

const urlOf = ({ services }: OperationContext) => new URL('/mcp', services.config.PUBLIC_URL).href

export const getDataTools = defineOperation({
  name: 'botApi.getDataTools',
  summary: 'Bot đã nối được vào mục Dữ liệu hay chưa',
  kind: 'query',
  input,
  output: z.object({ supported: z.boolean(), connected: z.boolean() }),
  permission,
  http: { method: 'GET', path },
  handler: async (ctx, { agentId }) => {
    const { tools, endpoint } = await toolsOf(ctx, agentId)
    if (!tools) return { supported: false, connected: false }
    // Mã đã bị xóa thì cấu hình còn nằm lại bên bot cũng không dùng được.
    if (!(await findToken(ctx.tx, agentId, ctx.services.secrets))) {
      return { supported: true, connected: false }
    }
    const connected = await explain(() => tools.connected(endpoint, urlOf(ctx)))
    return { supported: true, connected }
  },
})

export const connectDataTools = defineOperation({
  name: 'botApi.connectDataTools',
  summary: 'Cài MCP của Simple vào bot bằng mã của bot, để bot đọc và ghi các bộ dữ liệu được cấp',
  kind: 'mutation',
  input,
  output: z.object({ tools: z.number().int().describe('Số công cụ bot dùng được') }),
  permission,
  http: { method: 'POST', path },
  handler: async (ctx, { agentId }) => {
    const { tools, endpoint } = await toolsOf(ctx, agentId)
    if (!tools) {
      throw new AppError('bad_request', 'Nối dữ liệu cần nối Hermes bằng tài khoản dashboard')
    }
    // Bot gọi ngược lại ngay trong lúc thử, nên mã phải được tạo và lưu xong từ trước.
    const found = await findToken(ctx.tx, agentId, ctx.services.secrets)
    if (!found) throw new AppError('bad_request', 'Hãy tạo mã cho bot trước')
    const server = { url: urlOf(ctx), token: found.token }
    return { tools: await explain(() => tools.connect(endpoint, server)) }
  },
})

export const disconnectDataTools = defineOperation({
  name: 'botApi.disconnectDataTools',
  summary: 'Gỡ MCP của Simple khỏi bot',
  kind: 'mutation',
  input,
  output: Ok,
  permission,
  http: { method: 'DELETE', path },
  handler: async (ctx, { agentId }) => {
    const { tools, endpoint } = await toolsOf(ctx, agentId)
    if (tools) await explain(() => tools.disconnect(endpoint, urlOf(ctx)))
    return OK
  },
})
