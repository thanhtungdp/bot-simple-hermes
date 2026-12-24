import { FREE_VOICES, Id, OK, Ok, VoiceCheck } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { adapterFor, endpointOf, explain } from '../adapters'
import { getAgent, getServer } from '../agents.repo'

async function find({ tx, services }: OperationContext, id: string) {
  const { serverId, profile } = await getAgent(tx, id)
  const server = await getServer(tx, serverId)
  const { voice } = adapterFor(server.kind)
  if (!voice) throw new AppError('bad_request', 'Gọi thoại cần nối Hermes bằng tài khoản dashboard')
  return { voice, endpoint: endpointOf(server, profile, services) }
}

export const getVoice = defineOperation({
  name: 'agents.getVoice',
  summary: 'Giọng đọc của bot khi gọi thoại, và còn thiếu gì để gọi được',
  kind: 'query',
  input: z.object({ id: Id }),
  output: VoiceCheck,
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/voice' },
  handler: async (ctx, { id }) => {
    const { voice, endpoint } = await find(ctx, id)
    return explain(() => voice.check(endpoint))
  },
})

export const setUpVoice = defineOperation({
  name: 'agents.setUpVoice',
  summary:
    'Bật nghe và đọc bằng dịch vụ miễn phí, theo ngôn ngữ đã chọn. Mọi bot dùng chung profile đều đổi theo',
  kind: 'mutation',
  input: z.object({ id: Id, language: z.enum(['vi', 'en']) }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents/:id/voice/setup' },
  handler: async (ctx, { id, language }) => {
    const { voice, endpoint } = await find(ctx, id)
    await explain(() => voice.setUp(endpoint, language))
    return OK
  },
})

export const setVoice = defineOperation({
  name: 'agents.setVoice',
  summary: 'Đổi sang một giọng miễn phí của Edge. Mọi bot dùng chung profile đều đổi theo',
  kind: 'mutation',
  input: z.object({ id: Id, voice: z.enum(FREE_VOICES) }),
  output: Ok,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agents/:id/voice' },
  handler: async (ctx, { id, voice: name }) => {
    const { voice, endpoint } = await find(ctx, id)
    await explain(() => voice.setVoice(endpoint, name))
    return OK
  },
})
