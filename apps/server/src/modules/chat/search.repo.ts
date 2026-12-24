import type { Message } from '@simple/contracts'
import { files, members, messages, type Tx } from '@simple/db'
import {
  type AnyColumn,
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  or,
  type SQLWrapper,
  sql,
} from 'drizzle-orm'
import { toMessages } from './chat.repo'

const escapeLike = (word: string) => word.replace(/[\\%_]/g, '\\$&')

/** Nội dung tin đã bỏ dấu và chữ hoa, tính sẵn lúc lưu để không phải tính lại mỗi lần tìm. */
const SEARCH_KEY = sql`${messages}.search_key`
/** Chỉ mục tìm kiếm ghi theo từng cụm ba chữ cái. */
const INDEXED_LENGTH = 3
/** Chỗ một từ có thể bắt đầu: đầu tin, sau dấu cách, đầu dòng. */
const WORD_STARTS = ['', '% ', '%\n']

/**
 * Giống `containsAll` cho nội dung tin. Từ một hai chữ cái thì phải nằm ở đầu từ: "an" ra "an ninh"
 * chứ không ra "bàn". Nhờ vậy vẫn dùng được chỉ mục, thay vì đọc lại hàng triệu tin.
 */
const hasWords = (searchKey: SQLWrapper, words: string[]) =>
  and(
    ...words.map((word) => {
      const key = sql`simple_search_key(${escapeLike(word)})`
      if (word.normalize('NFC').length >= INDEXED_LENGTH) {
        return sql`${searchKey} like '%' || ${key} || '%'`
      }
      return or(
        ...WORD_STARTS.map((start) => sql`${searchKey} like ${start}::text || ${key} || '%'`),
      )
    }),
  )

/** Lọc bảng tin theo nội dung. */
export const mentionsAll = (words: string[]) => hasWords(SEARCH_KEY, words)

/** Mọi từ đều phải có mặt, không cần đúng thứ tự, không phân biệt dấu và chữ hoa. */
export const containsAll = (column: AnyColumn, words: string[]) =>
  and(
    ...words.map(
      (word) =>
        sql`simple_search_key(${column}) like '%' || simple_search_key(${escapeLike(word)}) || '%'`,
    ),
  )

interface SearchInput {
  userId: string
  words: string[]
  conversationId?: string | undefined
  before?: string | undefined
  limit: number
}

/** Số tin mới nhất được xem trước khi tìm trong toàn bộ lịch sử. */
const RECENT = 50_000
/** Tìm trong toàn bộ lịch sử mà quá lâu thì dừng, để không làm chậm người khác. */
const DEEP_TIMEOUT = '4s'
const QUERY_CANCELED = '57014'

const roomsOf = (tx: Tx, { userId, conversationId }: SearchInput) =>
  tx
    .select({ id: members.conversationId })
    .from(members)
    .where(
      and(
        eq(members.userId, userId),
        conversationId ? eq(members.conversationId, conversationId) : undefined,
      ),
    )

const notExpired = () => or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date()))

/**
 * Từ hay gặp thì có ngay trong những tin mới nhất, nên xem ở đó trước. PostgreSQL không đoán đúng
 * được hai trường hợp này khi nhiều từ hay đi cùng nhau, nên phải chia ra bằng tay.
 */
async function findRecent(tx: Tx, input: SearchInput): Promise<string[]> {
  const { conversationId, before, words, limit } = input
  const recent = tx
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      key: sql<string>`${SEARCH_KEY}`.as('key'),
    })
    .from(messages)
    .where(
      and(
        notExpired(),
        conversationId ? eq(messages.conversationId, conversationId) : undefined,
        before ? lt(messages.id, before) : undefined,
      ),
    )
    .orderBy(conversationId ? desc(messages.seq) : desc(messages.id))
    .limit(RECENT)
    .as('recent')
  const rows = await tx
    .select({ id: recent.id })
    .from(recent)
    .where(and(inArray(recent.conversationId, roomsOf(tx, input)), hasWords(recent.key, words)))
    .orderBy(desc(recent.id))
    .limit(limit)
  return rows.map(({ id }) => id)
}

/** Từ hiếm thì chỉ mục ra rất ít tin, nên lấy hết rồi mới lọc theo nơi người này tham gia. */
async function findDeep(tx: Tx, input: SearchInput): Promise<string[]> {
  const hits = tx.$with('hits').as(
    tx
      .select({ id: messages.id, conversationId: messages.conversationId })
      .from(messages)
      .where(
        and(
          mentionsAll(input.words),
          notExpired(),
          input.before ? lt(messages.id, input.before) : undefined,
        ),
      )
      // Chặn PostgreSQL gộp câu này vào câu ngoài.
      .offset(0),
  )
  const rows = await tx
    .with(hits)
    .select({ id: hits.id })
    .from(hits)
    .where(inArray(hits.conversationId, roomsOf(tx, input)))
    .orderBy(desc(hits.id))
    .limit(input.limit)
  return rows.map(({ id }) => id)
}

const isCanceled = (error: unknown) =>
  ((error as { cause?: { code?: string } }).cause?.code ?? '') === QUERY_CANCELED

async function findByText(tx: Tx, input: SearchInput): Promise<string[]> {
  const recent = await findRecent(tx, input)
  if (recent.length >= input.limit) return recent
  try {
    return await tx.transaction(async (inner) => {
      await inner.execute(sql.raw(`set local statement_timeout = '${DEEP_TIMEOUT}'`))
      const found = await findDeep(inner, input)
      await inner.execute(sql.raw('set local statement_timeout to default'))
      return found
    })
  } catch (error) {
    if (isCanceled(error)) return recent
    throw error
  }
}

/** Tìm trong nội dung tin và tên file, chỉ ở những nơi người này đang tham gia. Mới nhất trước. */
export async function searchMessages(tx: Tx, input: SearchInput): Promise<Message[]> {
  // Mỗi lần tìm chỉ dùng một nhân xử lý.
  await tx.execute(sql`set local max_parallel_workers_per_gather = 0`)
  const byText = await findByText(tx, input)
  const byFile = await tx
    .selectDistinct({ id: messages.id })
    .from(files)
    .innerJoin(messages, eq(messages.id, files.messageId))
    .where(
      and(
        inArray(messages.conversationId, roomsOf(tx, input)),
        notExpired(),
        input.before ? lt(messages.id, input.before) : undefined,
        containsAll(files.name, input.words),
      ),
    )
    .orderBy(desc(messages.id))
    .limit(input.limit)
  const ids = [...byText, ...byFile.map(({ id }) => id)]
  if (ids.length === 0) return []
  const rows = await tx
    .select()
    .from(messages)
    .where(inArray(messages.id, ids))
    .orderBy(desc(messages.id))
    .limit(input.limit)
  return toMessages(tx, rows)
}
