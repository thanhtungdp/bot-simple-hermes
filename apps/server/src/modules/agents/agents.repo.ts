import type { Agent, AgentServer } from '@simple/contracts'
import { agentServers, agents, agentUsers, type Db, machines, type Tx, users } from '@simple/db'
import { and, asc, eq, inArray } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import { isOnline } from '../machines'

const NEVER = { seenAt: null }
type ServerRow = typeof agentServers.$inferSelect

export const toServer = (row: ServerRow, machine?: { seenAt: Date | null }): AgentServer => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  baseUrl: row.baseUrl,
  machine: row.machineId ? { id: row.machineId, online: isOnline(machine ?? NEVER) } : null,
  maxConcurrentRuns: row.maxConcurrentRuns,
  createdAt: row.createdAt.toISOString(),
})

export async function insertServer(tx: Tx, values: typeof agentServers.$inferInsert) {
  const [row] = await tx.insert(agentServers).values(values).returning()
  if (!row) throw new Error('Không lưu được máy chủ')
  return toServer(row)
}

export async function updateCredential(tx: Tx, id: string, credential: string) {
  const [row] = await tx
    .update(agentServers)
    .set({ credential })
    .where(eq(agentServers.id, id))
    .returning()
  if (!row) throw notFound('máy chủ')
  return toServer(row)
}

export async function findServers(tx: Tx) {
  const rows = await tx
    .select({ server: agentServers, machine: { seenAt: machines.seenAt } })
    .from(agentServers)
    .leftJoin(machines, eq(machines.id, agentServers.machineId))
    .orderBy(asc(agentServers.id))
  return rows.map(({ server, machine }) => toServer(server, machine ?? undefined))
}

export async function findServerOfMachine(tx: Tx, machineId: string, kind: AgentServer['kind']) {
  const [row] = await tx
    .select()
    .from(agentServers)
    .where(and(eq(agentServers.machineId, machineId), eq(agentServers.kind, kind)))
  return row
}

export async function getServer(tx: Db | Tx, id: string) {
  const [row] = await tx.select().from(agentServers).where(eq(agentServers.id, id))
  if (!row) throw notFound('máy chủ')
  return row
}

export async function insertAgent(tx: Tx, values: typeof agents.$inferInsert): Promise<Agent> {
  const [row] = await tx.insert(agents).values(values).returning()
  if (!row) throw new Error('Không tạo được bot')
  return row
}

export async function getAgent(tx: Db | Tx, id: string): Promise<Agent> {
  const [row] = await tx.select().from(agents).where(eq(agents.id, id))
  if (!row) throw notFound('bot')
  return row
}

/** Danh sách cho người quản lý, gồm cả bot đang tắt. */
export const findAgents = (tx: Tx): Promise<Agent[]> =>
  tx.select().from(agents).orderBy(asc(agents.id))

export async function updateAgent(
  tx: Tx,
  id: string,
  change: Partial<typeof agents.$inferInsert>,
): Promise<Agent> {
  if (Object.values(change).every((value) => value === undefined)) return getAgent(tx, id)
  const [row] = await tx.update(agents).set(change).where(eq(agents.id, id)).returning()
  if (!row) throw notFound('bot')
  return row
}

export async function findAgentUsers(tx: Tx, agentId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: agentUsers.userId })
    .from(agentUsers)
    .where(eq(agentUsers.agentId, agentId))
  return rows.map(({ id }) => id)
}

export async function replaceAgentUsers(tx: Tx, agentId: string, userIds: string[]) {
  await tx.delete(agentUsers).where(eq(agentUsers.agentId, agentId))
  const ids = [...new Set(userIds)]
  if (ids.length === 0) return
  const known = await tx.select({ id: users.id }).from(users).where(inArray(users.id, ids))
  if (known.length < ids.length) throw notFound('người dùng')
  await tx.insert(agentUsers).values(ids.map((userId) => ({ agentId, userId })))
}
