import {
  conversations,
  type Db,
  dataAutomations,
  dataBaseAgents,
  dataFields,
  dataTables,
} from '@simple/db'
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm'

interface Said {
  conversationId: string
  sender?: { kind: string; id: string | null } | undefined
}

/**
 * Tin này có thể mang dữ liệu gắn nhãn: nó nằm trong bình luận của một bảng có nhãn, do tự động hóa
 * của bảng đó gửi, hoặc do một bot được đọc dữ liệu Mật viết. Không đoán theo nội dung, nên thà che
 * thừa còn hơn sót. Dùng ở những nơi gửi ra khỏi Simple: thông báo đẩy và webhook.
 */
export async function mayCarryLabelled(db: Db, { conversationId, sender }: Said) {
  if (sender?.kind === 'agent' && sender.id) {
    const [trusted] = await db
      .select({ id: dataBaseAgents.agentId })
      .from(dataBaseAgents)
      .where(and(eq(dataBaseAgents.agentId, sender.id), dataBaseAgents.readsSecret))
      .limit(1)
    if (trusted) return true
  }
  const room = db
    .select({ id: conversations.tableId })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
  const source = db
    .select({ id: dataAutomations.tableId })
    .from(dataAutomations)
    .where(eq(dataAutomations.id, sender?.id ?? conversationId))
  const [labelled] = await db
    .select({ id: dataTables.id })
    .from(dataTables)
    .leftJoin(
      dataFields,
      and(
        eq(dataFields.tableId, dataTables.id),
        ne(dataFields.sensitivity, 'normal'),
        isNull(dataFields.deletedAt),
      ),
    )
    .where(
      and(
        sender?.kind === 'webhook'
          ? or(sql`${dataTables.id} in ${room}`, sql`${dataTables.id} in ${source}`)
          : sql`${dataTables.id} in ${room}`,
        or(ne(dataTables.sensitivity, 'normal'), sql`${dataFields.id} is not null`),
      ),
    )
    .limit(1)
  return labelled !== undefined
}
