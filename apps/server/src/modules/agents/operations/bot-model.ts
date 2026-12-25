import { BotModels, Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { adapterFor, endpointOf, explain } from '../adapters'
import { getAgent, getServer } from '../agents.repo'

async function modelsOf({ tx, services }: OperationContext, agentId: string) {
  const { serverId, profile } = await getAgent(tx, agentId)
  const server = await getServer(tx, serverId)
  const { models } = adapterFor(server.kind)
  if (!models) {
    throw new AppError('bad_request', 'Chọn mô hình cần nối Hermes bằng tài khoản dashboard')
  }
  return { models, endpoint: endpointOf(server, profile, services) }
}

export const getModel = defineOperation({
  name: 'agents.getModel',
  summary: 'Mô hình bot đang dùng và các mô hình chọn được',
  kind: 'query',
  input: z.object({
    id: Id,
    refresh: z.stringbool().default(false).describe('Hỏi lại các nhà cung cấp, chậm hơn'),
  }),
  output: BotModels,
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/model' },
  handler: async (ctx, { id, refresh }) => {
    const { models, endpoint } = await modelsOf(ctx, id)
    return explain(() => models.list(endpoint, refresh))
  },
})

export const setModel = defineOperation({
  name: 'agents.setModel',
  summary: 'Đổi mô hình của bot. Mọi bot dùng chung profile đều đổi theo',
  kind: 'mutation',
  input: z.object({
    id: Id,
    provider: z.string().min(1).max(200),
    model: z.string().min(1).max(300),
    confirmed: z
      .boolean()
      .default(false)
      .describe('Đã đọc cảnh báo, ví dụ về giá. Thiếu thì mô hình cần xác nhận trả về lỗi 409.'),
  }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'PATCH', path: '/v1/agents/:id/model' },
  handler: async (ctx, { id, ...choice }) => {
    const { models, endpoint } = await modelsOf(ctx, id)
    const warning = await explain(() => models.set(endpoint, choice))
    if (warning) throw new AppError('conflict', warning)
    return OK
  },
})
