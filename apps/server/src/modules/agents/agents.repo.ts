import type { Agent, AgentServer } from '@simple/contracts'
import { agentServers, agents, type Tx } from '@simple/db'
import { asc, eq } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'

export const toServer = (row: typeof agentServers.$inferSelect): AgentServer => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  baseUrl: row.baseUrl,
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
  return (await tx.select().from(agentServers).orderBy(asc(agentServers.id))).map(toServer)
}

export async function getServer(tx: Tx, id: string) {
  const [row] = await tx.select().from(agentServers).where(eq(agentServers.id, id))
  if (!row) throw notFound('máy chủ')
  return row
}

export async function insertAgent(tx: Tx, values: typeof agents.$inferInsert): Promise<Agent> {
  const [row] = await tx.insert(agents).values(values).returning()
  if (!row) throw new Error('Không tạo được bot')
  return row
}

export async function findAgents(tx: Tx): Promise<Agent[]> {
  return tx.select().from(agents).orderBy(asc(agents.id))
}

export async function getAgent(tx: Tx, id: string): Promise<Agent> {
  const [row] = await tx.select().from(agents).where(eq(agents.id, id))
  if (!row) throw notFound('bot')
  return row
}
