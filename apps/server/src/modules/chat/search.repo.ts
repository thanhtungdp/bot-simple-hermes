import type { Message } from '@simple/contracts'
import { files, members, messages, type Tx } from '@simple/db'
import { type AnyColumn, and, desc, eq, gt, inArray, isNull, lt, or, sql } from 'drizzle-orm'
import { unionAll } from 'drizzle-orm/pg-core'
import { toMessages } from './chat.repo'

const escapeLike = (word: string) => word.replace(/[\\%_]/g, '\\$&')

/** Mọi từ đều phải có mặt, không cần đúng thứ tự, không phân biệt dấu và chữ hoa. */
export const containsAll = (column: AnyColumn, words: string[]) =>
  and(
    ...words.map(
      (word) =>
        sql`simple_search_key(${column}) like '%' || simple_search_key(${escapeLike(word)}) || '%'`,
    ),
  )

/** Tìm trong nội dung tin và tên file, chỉ ở những nơi người này đang tham gia. Mới nhất trước. */
export async function searchMessages(
  tx: Tx,
  input: {
    userId: string
    words: string[]
    conversationId?: string
    before?: string
    limit: number
  },
): Promise<Message[]> {
  const mine = tx
    .select({ id: members.conversationId })
    .from(members)
    .where(
      and(
        eq(members.userId, input.userId),
        input.conversationId ? eq(members.conversationId, input.conversationId) : undefined,
      ),
    )
  const visible = and(
    inArray(messages.conversationId, mine),
    or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date())),
    input.before ? lt(messages.id, input.before) : undefined,
  )
  // Tìm riêng từng bảng rồi mới gộp, để mỗi bên dùng được chỉ mục của mình.
  const byText = tx
    .select({ id: messages.id })
    .from(messages)
    .where(and(visible, containsAll(messages.text, input.words)))
    .orderBy(desc(messages.id))
    .limit(input.limit)
  const byFile = tx
    .selectDistinct({ id: messages.id })
    .from(files)
    .innerJoin(messages, eq(messages.id, files.messageId))
    .where(and(visible, containsAll(files.name, input.words)))
    .orderBy(desc(messages.id))
    .limit(input.limit)
  const found = unionAll(byText, byFile).as('found')
  const rows = await tx
    .select()
    .from(messages)
    .where(inArray(messages.id, tx.select({ id: found.id }).from(found)))
    .orderBy(desc(messages.id))
    .limit(input.limit)
  return toMessages(tx, rows)
}
