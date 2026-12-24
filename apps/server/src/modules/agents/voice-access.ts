import { conversations } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { usableAgents } from '../../platform/agent-access'
import { assertMember } from '../../platform/membership'
import { adapterFor, endpointOf } from './adapters'
import { getServer } from './agents.repo'

/** Gọi thoại chỉ có trong cuộc nhắn riêng với một bot, và người gọi phải còn quyền dùng bot đó. */
export async function voiceOf({ tx, userId, services }: OperationContext, conversationId: string) {
  await assertMember(tx, conversationId, userId)
  const [room] = await tx.select().from(conversations).where(eq(conversations.id, conversationId))
  if (!room?.agentId)
    throw new AppError('bad_request', 'Chỉ gọi được trong cuộc nhắn riêng với bot')
  const agent = (await usableAgents(tx, userId)).find(({ id }) => id === room.agentId)
  if (!agent) throw notFound('bot')
  const server = await getServer(tx, agent.serverId)
  const { voice, transcribe } = adapterFor(server.kind)
  return { voice, transcribe, endpoint: endpointOf(server, agent.profile, services) }
}

export async function assertVoice(ctx: OperationContext, conversationId: string) {
  const { voice, transcribe, endpoint } = await voiceOf(ctx, conversationId)
  if (!voice || !transcribe) {
    throw new AppError('bad_request', 'Gọi thoại cần nối Hermes bằng tài khoản dashboard')
  }
  return { voice, transcribe, endpoint }
}
