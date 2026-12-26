import { type AgentLook, findMentions, type Mentionable } from '@simple/contracts'
import {
  agents,
  conversationAgents,
  conversations,
  type Db,
  members,
  messages,
  type Tx,
  users,
} from '@simple/db'
import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { usableAgents } from '../../platform/agent-access'
import { assertMember } from '../../platform/membership'
import { agentsOfBase, readersOfRecord, recordOfRoom } from './record-room'

export async function agentsOfChannels(db: Db | Tx, ids: string[]) {
  const found = new Map<string, AgentLook[]>()
  if (ids.length === 0) return found
  const rows = await db
    .select({ conversationId: conversationAgents.conversationId, agent: agents })
    .from(conversationAgents)
    .innerJoin(agents, eq(agents.id, conversationAgents.agentId))
    .where(inArray(conversationAgents.conversationId, ids))
    .orderBy(asc(conversationAgents.addedAt), asc(agents.id))
  for (const { conversationId, agent } of rows) {
    found.set(conversationId, [...(found.get(conversationId) ?? []), agent])
  }
  return found
}

/** Bot gọi được ở nơi này: bot của kênh, hoặc mọi bot xem được bộ dữ liệu khi đây là bình luận. */
export async function agentsHere(tx: Db | Tx, conversationId: string): Promise<AgentLook[]> {
  const record = await recordOfRoom(tx, conversationId)
  if (record) return agentsOfBase(tx, record.baseId)
  return (await agentsOfChannels(tx, [conversationId])).get(conversationId) ?? []
}

export async function countMembers(tx: Tx, ids: string[]) {
  if (ids.length === 0) return new Map<string, number>()
  const rows = await tx
    .select({ id: members.conversationId, count: count() })
    .from(members)
    .where(inArray(members.conversationId, ids))
    .groupBy(members.conversationId)
  return new Map(rows.map((row) => [row.id, row.count]))
}

/** Người gọi tên được ở nơi này. Bình luận của một dòng thì là mọi người xem được dòng đó. */
export async function findMembers(tx: Tx, conversationId: string) {
  const record = await recordOfRoom(tx, conversationId)
  if (record) return readersOfRecord(tx, record)
  return tx
    .select({ id: users.id, name: users.name })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.conversationId, conversationId), isNull(users.disabledAt)))
    .orderBy(asc(users.name))
}

/** Kênh mà người gọi đang ở trong. Cuộc nhắn riêng không đổi được thành viên. */
export async function getChannel(ctx: OperationContext, id: string) {
  await assertMember(ctx.tx, id, ctx.userId)
  const [row] = await ctx.tx.select().from(conversations).where(eq(conversations.id, id))
  if (row?.kind !== 'channel' || row.recordId)
    throw new AppError('bad_request', 'Chỉ làm được với kênh nhóm')
  return row
}

/** Nơi chia topic được: kênh nhóm, và cuộc nhắn riêng với bot. */
export async function getTopicRoom(ctx: OperationContext, id: string) {
  await assertMember(ctx.tx, id, ctx.userId)
  const [row] = await ctx.tx.select().from(conversations).where(eq(conversations.id, id))
  if (!row || row.recordId || (row.kind !== 'channel' && !row.agentId)) {
    throw new AppError(
      'bad_request',
      'Chỉ chia topic được trong kênh nhóm và khi nhắn riêng với bot',
    )
  }
  return row
}

/** Người tạo kênh, hoặc người quản lý tài khoản. */
export const isChannelManager = (
  { principal, userId }: OperationContext,
  { createdBy }: { createdBy: string | null },
) => createdBy === userId || principal.permissions.has('users.manage')

export function assertChannelManager(ctx: OperationContext, channel: { createdBy: string | null }) {
  if (!isChannelManager(ctx, channel)) {
    throw new AppError('forbidden', 'Chỉ người tạo kênh hoặc quản trị làm được việc này')
  }
}

export async function addMembers(
  tx: Tx,
  conversationId: string,
  userIds: string[],
  { hidden = false }: { hidden?: boolean } = {},
) {
  const ids = [...new Set(userIds)]
  if (ids.length === 0) return
  const active = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, ids), isNull(users.disabledAt)))
  if (active.length < ids.length) throw notFound('người dùng')
  const [conversation] = await tx
    .select({ lastSeq: conversations.lastSeq })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
  // Tin có từ trước không tính là chưa đọc.
  const lastReadSeq = conversation?.lastSeq ?? 0
  await tx
    .insert(members)
    .values(ids.map((userId) => ({ conversationId, userId, lastReadSeq, hidden })))
    .onConflictDoNothing()
}

/** Chỉ đưa vào kênh được những bot mà chính mình được dùng. */
export async function addAgents(
  tx: Tx,
  {
    conversationId,
    userId,
    agentIds,
  }: { conversationId: string; userId: string; agentIds: string[] },
) {
  const ids = [...new Set(agentIds)]
  if (ids.length === 0) return
  const usable = new Set((await usableAgents(tx, userId)).map(({ id }) => id))
  if (ids.some((id) => !usable.has(id))) throw notFound('bot')
  await tx
    .insert(conversationAgents)
    .values(ids.map((agentId) => ({ conversationId, agentId })))
    .onConflictDoNothing()

  const present = (await agentsOfChannels(tx, [conversationId])).get(conversationId) ?? []
  const names = new Set(present.map(({ name }) => name.toLowerCase()))
  if (names.size < present.length) {
    throw new AppError('conflict', 'Kênh có hai bot trùng tên thì không biết đang gọi bot nào')
  }
}

export async function removeMembers(tx: Tx, conversationId: string, userIds: string[]) {
  if (userIds.length === 0) return
  await tx
    .delete(members)
    .where(and(eq(members.conversationId, conversationId), inArray(members.userId, userIds)))
}

export async function removeAgents(tx: Tx, conversationId: string, agentIds: string[]) {
  if (agentIds.length === 0) return
  await tx
    .delete(conversationAgents)
    .where(
      and(
        eq(conversationAgents.conversationId, conversationId),
        inArray(conversationAgents.agentId, agentIds),
      ),
    )
}

/**
 * Tìm những ai được gọi bằng @. Cuộc nhắn riêng thì mọi tin đều giao cho bot của nó.
 * Bot mà người gửi không được dùng thì từ chối ngay, thay vì để họ chờ một câu trả lời không tới.
 */
export async function resolveMentions(
  tx: Tx,
  input: { conversationId: string; userId: string; text: string },
): Promise<Mentionable[]> {
  const [row] = await tx
    .select({ kind: conversations.kind, recordId: conversations.recordId, agent: agents })
    .from(conversations)
    .leftJoin(agents, eq(agents.id, conversations.agentId))
    .where(eq(conversations.id, input.conversationId))
  if (row?.agent) {
    await assertUsable(tx, input.userId, [row.agent])
    return []
  }
  if (row?.kind !== 'channel' || !input.text.includes('@')) return []
  const people = await findMembers(tx, input.conversationId)
  const bots = await agentsHere(tx, input.conversationId)
  const everyone: Mentionable[] = [
    ...bots.map(({ id, name }) => ({ kind: 'agent' as const, id, name })),
    ...people.map((person) => ({ kind: 'user' as const, ...person })),
  ]
  const called = [...new Set(findMentions(input.text, everyone).map(({ target }) => target))]
  await assertUsable(
    tx,
    input.userId,
    called.filter(({ kind }) => kind === 'agent'),
  )
  // Được gọi trong bình luận thì từ đó theo dõi được phần bình luận này.
  if (row.recordId) {
    const people = called.flatMap(({ kind, id }) => (kind === 'user' ? id : []))
    await addMembers(tx, input.conversationId, people, { hidden: true })
  }
  return called
}

/** Tin tự động chỉ gọi người, không giao việc cho bot, để hai bot không gọi nhau mãi. */
export async function mentionPeople(tx: Tx, conversationId: string, text: string) {
  if (!text.includes('@')) return []
  const people = (await findMembers(tx, conversationId)).map((person) => ({
    kind: 'user' as const,
    ...person,
  }))
  return [...new Set(findMentions(text, people).map(({ target }) => target))]
}

async function assertUsable(tx: Tx, userId: string, wanted: { id: string; name: string }[]) {
  if (wanted.length === 0) return
  const usable = new Set((await usableAgents(tx, userId)).map(({ id }) => id))
  const refused = wanted.find(({ id }) => !usable.has(id))
  if (refused)
    throw new AppError('forbidden', `Bạn chưa được dùng ${refused.name}, hoặc bot đang tắt`)
}

/**
 * Luồng trả lời chỉ có một tầng: tin mở đầu luôn nằm ở luồng chính. Trả về topic của tin mở đầu, vì
 * cả luồng nằm trong đó.
 */
export async function assertThread(tx: Tx, conversationId: string, threadId: string) {
  const [root] = await tx
    .select({
      threadId: messages.threadId,
      topicId: messages.topicId,
    })
    .from(messages)
    .where(and(eq(messages.id, threadId), eq(messages.conversationId, conversationId)))
  if (!root) throw notFound('luồng trả lời')
  if (root.threadId) throw new AppError('bad_request', 'Tin này đã nằm trong một luồng trả lời')
  return root.topicId
}
