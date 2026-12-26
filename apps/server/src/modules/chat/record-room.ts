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
import { and, asc, eq, ne, or } from 'drizzle-orm'
import { readsBase } from '../../platform/base-readers'
import { seesRow } from '../../platform/row-scope'

/** Dòng đang được bình luận và bộ dữ liệu chứa nó. Trống khi đây là một cuộc trò chuyện thường. */
export async function recordOfRoom(tx: Db | Tx, conversationId: string) {
  const [row] = await tx
    .select({
      baseId: dataTables.baseId,
      tableId: dataTables.id,
      recordId: conversations.recordId,
    })
    .from(conversations)
    .innerJoin(dataTables, eq(dataTables.id, conversations.tableId))
    .where(eq(conversations.id, conversationId))
  return row
}

type RoomRecord = NonNullable<Awaited<ReturnType<typeof recordOfRoom>>>

export const readersOfRecord = (tx: Tx, { baseId, tableId, recordId }: RoomRecord) =>
  tx
    .select({ id: users.id, name: users.name })
    .from(users)
    .innerJoin(dataBases, eq(dataBases.id, baseId))
    .where(and(readsBase(tx), recordId ? seesRow(users.id, tableId, recordId) : undefined))
    .orderBy(asc(users.name))

/** Bot dùng được bộ dữ liệu. Bảng gắn nhãn Mật thì chỉ bot được cấp riêng. */
export async function agentsOfTable(
  tx: Db | Tx,
  { baseId, tableId }: { baseId: string; tableId: string },
) {
  const rows = await tx
    .select({ agent: agents })
    .from(dataBaseAgents)
    .innerJoin(agents, eq(agents.id, dataBaseAgents.agentId))
    .innerJoin(dataTables, eq(dataTables.id, tableId))
    .where(
      and(
        eq(dataBaseAgents.baseId, baseId),
        eq(agents.enabled, true),
        or(ne(dataTables.sensitivity, 'secret'), dataBaseAgents.readsSecret),
      ),
    )
    .orderBy(asc(agents.id))
  return rows.map(({ agent }) => agent)
}
