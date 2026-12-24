import { type FileInfo, QUOTE_LENGTH, type Quote } from '@simple/contracts'
import { type Db, messages, type Tx } from '@simple/db'
import { and, eq, inArray } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import { filesOfMessages } from '../files'

type MessageRow = typeof messages.$inferSelect

/** Tới giờ là coi như đã xóa, dù Worker chưa kịp dọn. */
export const isErased = ({ erasedAt, expiresAt }: Pick<MessageRow, 'erasedAt' | 'expiresAt'>) =>
  erasedAt !== null || (expiresAt !== null && expiresAt <= new Date())

const toQuote = (row: MessageRow, files: FileInfo[] = []): Quote => {
  const erased = isErased(row)
  return {
    id: row.id,
    seq: row.seq,
    sender: { kind: row.senderKind, id: row.senderId, name: row.senderName },
    text: erased ? '' : row.text.slice(0, QUOTE_LENGTH),
    files: erased ? [] : files.slice(0, 1),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    erased,
  }
}

/** Các tin được trích dẫn, tìm theo mã. */
export async function quotesOf(db: Db | Tx, ids: string[]) {
  const wanted = [...new Set(ids)]
  if (wanted.length === 0) return new Map<string, Quote>()
  const rows = await db.select().from(messages).where(inArray(messages.id, wanted))
  const files = await filesOfMessages(db, wanted)
  return new Map(rows.map((row) => [row.id, toQuote(row, files.get(row.id))]))
}

/** Chỉ trích dẫn được tin còn nội dung trong cùng cuộc trò chuyện. */
export async function assertQuotable(tx: Tx, conversationId: string, messageId: string) {
  const [row] = await tx
    .select()
    .from(messages)
    .where(and(eq(messages.id, messageId), eq(messages.conversationId, conversationId)))
  if (!row) throw notFound('tin được trích dẫn')
  if (isErased(row)) throw new AppError('bad_request', 'Tin được trích dẫn đã tự xóa')
}
