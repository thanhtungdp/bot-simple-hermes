import {
  agents,
  conversations,
  type Db,
  dataBaseAgents,
  dataBases,
  dataTables,
  type Tx,
  users,
} from '@simple/db'
import { and, asc, eq } from 'drizzle-orm'
import { readsBase } from '../../platform/base-readers'

/** Bộ dữ liệu chứa dòng đang được bình luận. Trống khi đây là một cuộc trò chuyện thường. */
export async function baseOfRoom(tx: Db | Tx, conversationId: string) {
  const [row] = await tx
    .select({ baseId: dataTables.baseId })
    .from(conversations)
    .innerJoin(dataTables, eq(dataTables.id, conversations.tableId))
    .where(eq(conversations.id, conversationId))
  return row?.baseId
}

export const readersOfBase = (tx: Tx, baseId: string) =>
  tx
    .select({ id: users.id, name: users.name })
    .from(users)
    .innerJoin(dataBases, eq(dataBases.id, baseId))
    .where(readsBase(tx))
    .orderBy(asc(users.name))

export async function agentsOfBase(tx: Db | Tx, baseId: string) {
  const rows = await tx
    .select({ agent: agents })
    .from(dataBaseAgents)
    .innerJoin(agents, eq(agents.id, dataBaseAgents.agentId))
    .where(and(eq(dataBaseAgents.baseId, baseId), eq(agents.enabled, true)))
    .orderBy(asc(agents.id))
  return rows.map(({ agent }) => agent)
}
