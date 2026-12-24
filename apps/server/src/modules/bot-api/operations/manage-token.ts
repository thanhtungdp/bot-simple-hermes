import { BotChat, BotToken, Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findChats, findToken, getEnabledAgent, issueToken, removeToken } from '../bot-api.repo'

const path = '/v1/agents/:agentId/token'
const permission = 'agents.manage'
const input = z.object({ agentId: Id })

export const getBotToken = defineOperation({
  name: 'botApi.getToken',
  summary: 'Mã của bot, để phần mềm khác nhắn tin dưới tên bot',
  kind: 'query',
  input,
  output: z.object({ token: BotToken.nullable() }),
  permission,
  http: { method: 'GET', path },
  secretOutput: true,
  handler: async ({ tx, services }, { agentId }) => ({
    token: await findToken(tx, agentId, services.secrets),
  }),
})

export const issueBotToken = defineOperation({
  name: 'botApi.issueToken',
  summary: 'Tạo mã mới cho bot. Mã cũ hết tác dụng ngay',
  kind: 'mutation',
  input,
  output: z.object({ token: BotToken }),
  permission,
  http: { method: 'POST', path },
  secretOutput: true,
  handler: async ({ tx, services, userId }, { agentId }) => {
    await getEnabledAgent(tx, agentId)
    return { token: await issueToken(tx, { agentId, userId }, services.secrets) }
  },
})

export const revokeBotToken = defineOperation({
  name: 'botApi.revokeToken',
  summary: 'Xóa mã của bot, có hiệu lực ngay',
  kind: 'mutation',
  input,
  output: Ok,
  permission,
  http: { method: 'DELETE', path },
  handler: async ({ tx }, { agentId }) => {
    await removeToken(tx, agentId)
    return OK
  },
})

export const listBotChats = defineOperation({
  name: 'botApi.listChats',
  summary: 'Những kênh và người mà bot nhắn tới được, kèm chat_id',
  kind: 'query',
  input,
  output: z.object({ items: z.array(BotChat) }),
  permission,
  http: { method: 'GET', path: '/v1/agents/:agentId/chats' },
  handler: async ({ tx, userId }, { agentId }) => ({
    items: await findChats(tx, agentId, userId),
  }),
})
