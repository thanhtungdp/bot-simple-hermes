import type { FileInfo, Mention, Message, Quote, Reaction } from '@simple/contracts'
import { conversations, type Db, messages, type Tx } from '@simple/db'
import { and, asc, desc, eq, gt, lt, sql } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import { attachFiles, filesOfMessages } from '../files'
import { isErased, quotesOf } from './quotes.repo'
import { reactionsOf } from './reactions.repo'
import { touchTopic } from './topics.repo'

const HOUR_MS = 3_600_000

type MessageRow = typeof messages.$inferSelect

interface Extras {
  files?: FileInfo[] | undefined
  reactions?: Reaction[] | undefined
  quote?: Quote | undefined
}

const toMessage = (
  row: MessageRow,
  { files = [], reactions = [], quote }: Extras = {},
): Message => ({
  id: row.id,
  conversationId: row.conversationId,
  seq: row.seq,
  sender: { kind: row.senderKind, id: row.senderId, name: row.senderName },
  ...(isErased(row)
    ? { text: '', files: [], mentions: [], reactions: [], replyTo: null, erased: true }
    : {
        text: row.text,
        files,
        mentions: row.mentions,
        reactions,
        replyTo: quote ?? null,
        erased: false,
      }),
  threadId: row.threadId,
  topicId: row.topicId,
  clientId: row.clientId,
  runId: row.runId,
  review: row.reviewStatus && {
    status: row.reviewStatus,
    by: row.reviewedBy,
    at: row.reviewedAt?.toISOString() ?? null,
  },
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt?.toISOString() ?? null,
})

const quotedBy = (rows: MessageRow[]) => rows.flatMap(({ replyToId }) => replyToId ?? [])

/** Kèm file, cảm xúc và tin được trích dẫn của từng tin. */
export async function toMessages(tx: Db | Tx, rows: MessageRow[]): Promise<Message[]> {
  const ids = rows.map((row) => row.id)
  const files = await filesOfMessages(tx, ids)
  const reactions = await reactionsOf(tx, ids)
  const quotes = await quotesOf(tx, quotedBy(rows))
  return rows.map((row) =>
    toMessage(row, {
      files: files.get(row.id),
      reactions: reactions.get(row.id),
      quote: quotes.get(row.replyToId ?? ''),
    }),
  )
}

export async function findMessages(
  tx: Tx,
  query: { conversationId: string; afterSeq?: number; beforeSeq?: number; limit: number },
) {
  const forward = query.afterSeq !== undefined
  const rows = await tx
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, query.conversationId),
        query.afterSeq === undefined ? undefined : gt(messages.seq, query.afterSeq),
        query.beforeSeq === undefined ? undefined : lt(messages.seq, query.beforeSeq),
      ),
    )
    .orderBy(forward ? asc(messages.seq) : desc(messages.seq))
    .limit(query.limit)
  return toMessages(tx, forward ? rows : rows.reverse())
}

export interface NewMessage {
  conversationId: string
  sender: Message['sender']
  text: string
  threadId?: string | null
  topicId?: string | null
  replyToId?: string | null
  mentions?: Mention[]
  clientId?: string
  runId?: string
  fileIds?: string[]
  /** File phải có người duyệt. */
  needsReview?: boolean
}

/**
 * Tăng số thứ tự trước để khóa cuộc trò chuyện: các tin gửi cùng lúc xếp hàng tại đây,
 * nên số thứ tự không bao giờ hở hoặc hiện ra sai trước sau.
 */
export async function appendMessage(
  tx: Tx,
  input: NewMessage,
): Promise<{ message: Message; created: boolean }> {
  const [conversation] = await tx
    .select({ lastSeq: conversations.lastSeq, ttlHours: conversations.ttlHours })
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .for('update')
  if (!conversation) throw notFound('cuộc trò chuyện')

  const existing = await findByClientId(tx, input)
  if (existing) {
    const [message] = await toMessages(tx, [existing])
    if (message) return { message, created: false }
  }

  const seq = conversation.lastSeq + 1
  await tx
    .update(conversations)
    .set({ lastSeq: sql`${conversations.lastSeq} + 1` })
    .where(eq(conversations.id, input.conversationId))
  // Topic vừa bị xóa trong lúc bot đang trả lời: tin này cũng coi như đã xóa.
  const orphaned = !(await touchTopic(tx, input.conversationId, input.topicId ?? null, seq))
  const [row] = await tx
    .insert(messages)
    .values({
      conversationId: input.conversationId,
      seq,
      senderKind: input.sender.kind,
      senderId: input.sender.id,
      senderName: input.sender.name,
      text: input.text,
      threadId: input.threadId,
      topicId: input.topicId,
      replyToId: input.replyToId,
      mentions: input.mentions,
      clientId: input.clientId,
      runId: input.runId,
      reviewStatus: input.needsReview ? 'waiting' : null,
      expiresAt: expiryOf(orphaned ? 0 : conversation.ttlHours),
    })
    .returning()
  if (!row) throw new Error('Không lưu được tin nhắn')
  const files = await attachFiles(tx, {
    messageId: row.id,
    conversationId: input.conversationId,
    uploadedBy: input.sender.kind === 'user' ? input.sender.id : null,
    fileIds: input.fileIds ?? [],
  })
  const quote = (await quotesOf(tx, quotedBy([row]))).get(row.replyToId ?? '')
  return { message: toMessage(row, { files, quote }), created: true }
}

const expiryOf = (hours: number | null) =>
  hours === null ? null : new Date(Date.now() + hours * HOUR_MS)

async function findByClientId(tx: Tx, input: NewMessage) {
  if (!input.clientId || !input.sender.id) return undefined
  const [row] = await tx
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, input.conversationId),
        eq(messages.senderId, input.sender.id),
        eq(messages.clientId, input.clientId),
      ),
    )
  return row
}
