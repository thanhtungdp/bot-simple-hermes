import type { Conversation, Message } from '@simple/contracts'
import { conversations, members, messages, type Tx } from '@simple/db'
import { and, asc, desc, eq, gt, lt, sql } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'

type MessageRow = typeof messages.$inferSelect

const toMessage = (row: MessageRow): Message => ({
  id: row.id,
  conversationId: row.conversationId,
  seq: row.seq,
  sender: { kind: row.senderKind, id: row.senderId, name: row.senderName },
  text: row.text,
  clientId: row.clientId,
  createdAt: row.createdAt.toISOString(),
})

const toConversation = (row: typeof conversations.$inferSelect): Conversation => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  lastSeq: row.lastSeq,
  createdAt: row.createdAt.toISOString(),
})

/** Người ngoài cuộc trò chuyện nhận "không tìm thấy", để không lộ là nó có tồn tại. */
export async function assertMember(tx: Tx, conversationId: string, userId: string) {
  const [row] = await tx
    .select({ userId: members.userId })
    .from(members)
    .where(and(eq(members.conversationId, conversationId), eq(members.userId, userId)))
  if (!row) throw notFound('cuộc trò chuyện')
}

export async function insertConversation(tx: Tx, input: { title: string; userId: string }) {
  const [row] = await tx
    .insert(conversations)
    .values({ kind: 'channel', title: input.title, createdBy: input.userId })
    .returning()
  if (!row) throw new Error('Không tạo được cuộc trò chuyện')
  await tx.insert(members).values({ conversationId: row.id, userId: input.userId })
  return toConversation(row)
}

export async function findConversations(tx: Tx, userId: string) {
  const rows = await tx
    .select({ conversation: conversations })
    .from(conversations)
    .innerJoin(members, eq(members.conversationId, conversations.id))
    .where(eq(members.userId, userId))
    .orderBy(desc(conversations.id))
  return rows.map((row) => toConversation(row.conversation))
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
  return (forward ? rows : rows.reverse()).map(toMessage)
}

export interface NewMessage {
  conversationId: string
  sender: Message['sender']
  text: string
  clientId?: string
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
    .select({ lastSeq: conversations.lastSeq })
    .from(conversations)
    .where(eq(conversations.id, input.conversationId))
    .for('update')
  if (!conversation) throw notFound('cuộc trò chuyện')

  const existing = await findByClientId(tx, input)
  if (existing) return { message: toMessage(existing), created: false }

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
      clientId: input.clientId,
    })
    .returning()
  if (!row) throw new Error('Không lưu được tin nhắn')
  return { message: toMessage(row), created: true }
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
