import { conversations, messages, type Tx } from '@simple/db'
import { and, count, eq, isNull } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { openRecordRoom } from '../chat'
import { readRecord } from '../records'

interface Target {
  tableId: string
  id: string
}

export async function findRoom(tx: Tx, { tableId, id }: Target) {
  const [row] = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.tableId, tableId), eq(conversations.recordId, id)))
  return row?.id
}

export async function countComments(tx: Tx, conversationId: string) {
  const [row] = await tx
    .select({ count: count() })
    .from(messages)
    .where(and(eq(messages.conversationId, conversationId), isNull(messages.erasedAt)))
  return row?.count ?? 0
}

/** Mở phần bình luận của dòng, đặt lại tên theo dòng để thông báo gọi đúng tên hiện tại. */
export async function openRoom(tx: Tx, principal: Principal, { tableId, id }: Target) {
  const { table, record } = await readRecord(tx, principal, { tableId, id, format: 'names' })
  const name = String(record.fields[table.primary.name] ?? '').slice(0, 80)
  return openRecordRoom(tx, {
    tableId,
    recordId: id,
    title: name || table.name,
    userId: principal.kind === 'bot' ? null : principal.userId,
  })
}
