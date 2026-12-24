import type { AgentLook, Mentionable } from '@simple/contracts'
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
import { assertMember } from '../../platform/membership'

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

export async function countMembers(tx: Tx, ids: string[]) {
  if (ids.length === 0) return new Map<string, number>()
  const rows = await tx
    .select({ id: members.conversationId, count: count() })
    .from(members)
    .where(inArray(members.conversationId, ids))
    .groupBy(members.conversationId)
  return new Map(rows.map((row) => [row.id, row.count]))
}

export const findMembers = (tx: Tx, conversationId: string) =>
  tx
    .select({ id: users.id, name: users.name })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.conversationId, conversationId), isNull(users.disabledAt)))
    .orderBy(asc(users.name))

/** Kênh mà người gọi đang ở trong. Cuộc nhắn riêng với bot không đổi được thành viên. */
export async function getChannel(ctx: OperationContext, id: string) {
  await assertMember(ctx.tx, id, ctx.userId)
  const [row] = await ctx.tx.select().from(conversations).where(eq(conversations.id, id))
  if (row?.kind !== 'channel') throw new AppError('bad_request', 'Chỉ làm được với kênh nhóm')
  return row
}

/** Người tạo kênh, hoặc người quản lý tài khoản. */
export function assertChannelManager(
  { principal, userId }: OperationContext,
  { createdBy }: { createdBy: string | null },
) {
  if (createdBy !== userId && !principal.permissions.has('users.manage')) {
    throw new AppError('forbidden', 'Chỉ người tạo kênh hoặc quản trị làm được việc này')
  }
}

export async function addMembers(tx: Tx, conversationId: string, userIds: string[]) {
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
    .values(ids.map((userId) => ({ conversationId, userId, lastReadSeq })))
    .onConflictDoNothing()
}

export async function addAgents(tx: Tx, conversationId: string, agentIds: string[]) {
  const ids = [...new Set(agentIds)]
  if (ids.length === 0) return
  const enabled = await tx
    .select({ id: agents.id })
    .from(agents)
    .where(and(inArray(agents.id, ids), eq(agents.enabled, true)))
  if (enabled.length < ids.length) throw notFound('bot')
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

/** Những ai gọi được bằng @ ở đây. Cuộc nhắn riêng với bot thì không cần gọi. */
export async function findMentionable(tx: Tx, conversationId: string): Promise<Mentionable[]> {
  const [row] = await tx
    .select({ kind: conversations.kind })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
  if (row?.kind !== 'channel') return []
  const people = await findMembers(tx, conversationId)
  const bots = (await agentsOfChannels(tx, [conversationId])).get(conversationId) ?? []
  return [
    ...bots.map(({ id, name }) => ({ kind: 'agent' as const, id, name })),
    ...people.map((person) => ({ kind: 'user' as const, ...person })),
  ]
}

/** Chủ đề chỉ có một tầng: luôn trả lời vào tin mở đầu nằm ở luồng chính của kênh. */
export async function assertThread(tx: Tx, conversationId: string, threadId: string) {
  const [root] = await tx
    .select({ threadId: messages.threadId, kind: conversations.kind })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(and(eq(messages.id, threadId), eq(messages.conversationId, conversationId)))
  if (!root) throw notFound('chủ đề')
  if (root.threadId || root.kind !== 'channel') {
    throw new AppError('bad_request', 'Tin này không mở được chủ đề')
  }
}
