import type { FileInfo, Mention, Message, Reaction } from '@simple/contracts'
import { conversations, type Db, messages, type Tx } from '@simple/db'
import { and, asc, desc, eq, gt, lt, sql } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import { attachFiles, filesOfMessages } from '../files'
import { reactionsOf } from './reactions.repo'

const HOUR_MS = 3_600_000

type MessageRow = typeof messages.$inferSelect

/** Tới giờ là coi như đã xóa, dù Worker chưa kịp dọn. */
const isErased = ({ erasedAt, expiresAt }: MessageRow) =>
  erasedAt !== null || (expiresAt !== null && expiresAt <= new Date())

const toMessage = (
  row: MessageRow,
  files: FileInfo[] = [],
  reactions: Reaction[] = [],
): Message => ({
  id: row.id,
  conversationId: row.conversationId,
  seq: row.seq,
  sender: { kind: row.senderKind, id: row.senderId, name: row.senderName },
  ...(isErased(row)
    ? { text: '', files: [], mentions: [], reactions: [], erased: true }
    : { text: row.text, files, mentions: row.mentions, reactions, erased: false }),
  threadId: row.threadId,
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

/** Kèm file và cảm xúc của từng tin. */
export async function toMessages(tx: Db | Tx, rows: MessageRow[]): Promise<Message[]> {
  const ids = rows.map((row) => row.id)
  const files = await filesOfMessages(tx, ids)
  const reactions = await reactionsOf(tx, ids)
  return rows.map((row) => toMessage(row, files.get(row.id), reactions.get(row.id)))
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
      mentions: input.mentions,
      clientId: input.clientId,
      runId: input.runId,
      reviewStatus: input.needsReview ? 'waiting' : null,
      expiresAt: conversation.ttlHours
        ? new Date(Date.now() + conversation.ttlHours * HOUR_MS)
        : null,
    })
    .returning()
  if (!row) throw new Error('Không lưu được tin nhắn')
  const files = await attachFiles(tx, {
    messageId: row.id,
    conversationId: input.conversationId,
    uploadedBy: input.sender.kind === 'user' ? input.sender.id : null,
    fileIds: input.fileIds ?? [],
  })
  return { message: toMessage(row, files), created: true }
}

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
