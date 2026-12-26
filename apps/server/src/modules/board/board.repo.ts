import { type BoardItem, MAX_BOARD_ITEMS, type Person } from '@simple/contracts'
import { boardItems, boardVotes, messages, type Tx, users } from '@simple/db'
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import { filesOfMessages } from '../files'

const MAX_PREVIEW = 300

async function votesOf(tx: Tx, itemIds: string[]) {
  const found = new Map<string, Person[]>()
  if (itemIds.length === 0) return found
  const rows = await tx
    .select({
      itemId: boardVotes.itemId,
      option: boardVotes.option,
      id: users.id,
      name: users.name,
    })
    .from(boardVotes)
    .innerJoin(users, eq(users.id, boardVotes.userId))
    .where(inArray(boardVotes.itemId, itemIds))
    .orderBy(asc(boardVotes.createdAt))
  for (const { itemId, option, id, name } of rows) {
    const key = `${itemId}:${option}`
    found.set(key, [...(found.get(key) ?? []), { id, name }])
  }
  return found
}

/**
 * Tin ghim đứng trước, theo thứ tự đã sắp xếp. Phần còn lại mới nhất trước.
 * Tin được ghim mà đã tự xóa thì mục ghim cũng biến mất.
 */
export async function findBoard(tx: Tx, conversationId: string): Promise<BoardItem[]> {
  const rows = await tx
    .select({ item: boardItems, message: messages, author: users })
    .from(boardItems)
    .leftJoin(messages, eq(messages.id, boardItems.messageId))
    .leftJoin(users, eq(users.id, boardItems.createdBy))
    .where(
      and(
        eq(boardItems.conversationId, conversationId),
        isNull(messages.erasedAt),
        or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date())),
      ),
    )
    .orderBy(
      desc(eq(boardItems.kind, 'pin')),
      sql`${boardItems.position} asc nulls first`,
      desc(boardItems.id),
    )
    .limit(MAX_BOARD_ITEMS)
  const votes = await votesOf(
    tx,
    rows.map(({ item }) => item.id),
  )
  const files = await filesOfMessages(
    tx,
    rows.flatMap(({ message }) => (message ? [message.id] : [])),
  )
  return rows.map(({ item, message, author }) => ({
    id: item.id,
    conversationId,
    kind: item.kind,
    text: message ? message.text.slice(0, MAX_PREVIEW) : item.text,
    message: message && {
      id: message.id,
      seq: message.seq,
      threadId: message.threadId,
      topicId: message.topicId,
      senderName: message.senderName,
      files: files.get(message.id) ?? [],
    },
    options: item.options.map((text, index) => ({
      text,
      voters: votes.get(`${item.id}:${index}`) ?? [],
    })),
    dueAt: item.dueAt?.toISOString() ?? null,
    done: item.remindedAt !== null,
    createdBy: author && { id: author.id, name: author.name },
    createdAt: item.createdAt.toISOString(),
  }))
}

export async function getItem(tx: Tx, id: string) {
  const [item] = await tx.select().from(boardItems).where(eq(boardItems.id, id))
  if (!item) throw notFound('mục này')
  return item
}
