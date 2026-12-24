import type { Message } from '@simple/contracts'
import { messages, type Tx } from '@simple/db'
import { and, asc, count, desc, eq, gt, inArray, isNull, lt, or } from 'drizzle-orm'
import { toMessages } from './chat.repo'

/** Topic chung không có mã riêng. */
export const GENERAL_TOPIC = 'general'

export interface PageQuery {
  conversationId: string
  afterSeq?: number | undefined
  beforeSeq?: number | undefined
  /** Chỉ lấy tin của một topic, để không phải tải cả nhóm mới thấy đủ. */
  topicId?: string | undefined
  /** Chỉ lấy một luồng trả lời, gồm cả tin mở đầu. */
  threadId?: string | undefined
  limit: number
}

const topicIs = (topicId: string) =>
  topicId === GENERAL_TOPIC ? isNull(messages.topicId) : eq(messages.topicId, topicId)

/** Một trang tin, luôn trả về theo thứ tự cũ trước mới sau. */
export async function findMessages(tx: Tx, query: PageQuery): Promise<Message[]> {
  const { conversationId, afterSeq, beforeSeq, topicId, threadId, limit } = query
  const forward = afterSeq !== undefined
  const inRange = and(
    eq(messages.conversationId, conversationId),
    forward ? gt(messages.seq, afterSeq) : undefined,
    beforeSeq === undefined ? undefined : lt(messages.seq, beforeSeq),
  )
  // Hỏi riêng tin mở đầu và tin trả lời, để mỗi câu dùng đúng chỉ mục của mình.
  const root = threadId
    ? await tx
        .select()
        .from(messages)
        .where(and(eq(messages.id, threadId), inRange))
    : []
  const rows = await tx
    .select()
    .from(messages)
    .where(
      and(
        inRange,
        threadId ? eq(messages.threadId, threadId) : undefined,
        topicId ? topicIs(topicId) : undefined,
      ),
    )
    .orderBy(forward ? asc(messages.seq) : desc(messages.seq))
    .limit(limit)
  const page = forward ? [...root, ...rows].slice(0, limit) : [...rows, ...root].slice(0, limit)
  const found = await toMessages(tx, forward ? page : page.reverse())
  const replies = await countReplies(
    tx,
    found.flatMap((item) => (item.threadId ? [] : item.id)),
  )
  return found.map((item) => {
    const total = replies.get(item.id)
    return total ? { ...item, replies: total } : item
  })
}

async function countReplies(tx: Tx, ids: string[]) {
  if (ids.length === 0) return new Map<string | null, number>()
  const rows = await tx
    .select({ id: messages.threadId, total: count() })
    .from(messages)
    .where(
      and(
        inArray(messages.threadId, ids),
        isNull(messages.erasedAt),
        or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date())),
      ),
    )
    .groupBy(messages.threadId)
  return new Map(rows.map(({ id, total }) => [id, total]))
}
