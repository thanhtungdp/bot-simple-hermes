import type { Topic } from '@simple/contracts'
import { conversations, type Db, members, messages, type Tx, topicStates, topics } from '@simple/db'
import { and, asc, count, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { notifyConversations } from '../../platform/live'
import { assertChannelManager, findMembers, getTopicRoom, isChannelManager } from './channel.repo'

type TopicRow = typeof topics.$inferSelect

/** Tin của topic chung mang `topicId` rỗng, nên phải so theo cách riêng. */
const belongsTo = or(eq(messages.topicId, topics.id), and(topics.general, isNull(messages.topicId)))

/** Topic của từng kênh nhìn từ một người: topic chung, rồi topic ghim, rồi topic mới có tin. */
export async function topicsOf(tx: Tx, userId: string, conversationIds: string[]) {
  const found = new Map<string, Topic[]>()
  if (conversationIds.length === 0) return found
  const visible = and(inArray(topics.conversationId, conversationIds), isNull(topics.deletedAt))
  const states = and(eq(topicStates.topicId, topics.id), eq(topicStates.userId, userId))
  const waiting = await tx
    .select({ id: topics.id, count: count() })
    .from(topics)
    .innerJoin(
      members,
      and(eq(members.conversationId, topics.conversationId), eq(members.userId, userId)),
    )
    .leftJoin(topicStates, states)
    .innerJoin(
      messages,
      and(
        eq(messages.conversationId, topics.conversationId),
        belongsTo,
        sql`${messages.seq} > greatest(${members.lastReadSeq}, ${topicStates.lastReadSeq})`,
        sql`${messages.senderId} is distinct from ${userId}`,
        isNull(messages.erasedAt),
      ),
    )
    .where(visible)
    .groupBy(topics.id)
  const unread = new Map(waiting.map((row) => [row.id, row.count]))
  const rows = await tx
    .select({ topic: topics, muted: topicStates.muted })
    .from(topics)
    .leftJoin(topicStates, states)
    .where(visible)
    .orderBy(desc(topics.general), desc(topics.pinned), desc(topics.lastSeq), asc(topics.id))
  for (const { topic, muted } of rows) {
    const { conversationId } = topic
    const item = toTopic(topic, { unread: unread.get(topic.id) ?? 0, muted: muted ?? false })
    found.set(conversationId, [...(found.get(conversationId) ?? []), item])
  }
  return found
}

const toTopic = (row: TopicRow, mine: Pick<Topic, 'unread' | 'muted'>): Topic => ({
  id: row.id,
  number: row.number,
  title: row.title,
  icon: row.icon,
  general: row.general,
  task: row.task,
  pinned: row.pinned,
  closed: row.closed,
  createdBy: row.createdBy,
  lastSeq: row.lastSeq,
  ...mine,
})

export async function getTopic(tx: Tx, id: string): Promise<TopicRow> {
  const [row] = await tx
    .select()
    .from(topics)
    .where(and(eq(topics.id, id), isNull(topics.deletedAt)))
  if (!row) throw notFound('topic')
  return row
}

/** Người mở topic sửa được topic của mình, người quản lý kênh sửa được mọi topic. */
export async function getManagedTopic(ctx: OperationContext, id: string) {
  const topic = await getTopic(ctx.tx, id)
  const channel = await getTopicRoom(ctx, topic.conversationId)
  if (topic.createdBy !== ctx.userId || topic.general) assertChannelManager(ctx, channel)
  return topic
}

/** Nơi tin mới sẽ nằm. Topic đã đóng thì chỉ người quản lý kênh còn nhắn được. */
export async function resolveTopic(
  ctx: OperationContext,
  conversationId: string,
  topicId: string | null,
): Promise<string | null> {
  const [row] = await ctx.tx
    .select({ topic: topics, createdBy: conversations.createdBy, on: conversations.topicsEnabled })
    .from(conversations)
    .leftJoin(
      topics,
      and(
        eq(topics.conversationId, conversations.id),
        isNull(topics.deletedAt),
        topicId ? eq(topics.id, topicId) : topics.general,
      ),
    )
    .where(eq(conversations.id, conversationId))
  // Kênh vừa tắt topic thì tin đang chờ gửi vẫn vào luồng chung của kênh.
  if (!row?.on) return null
  if (topicId && !row.topic) throw notFound('topic')
  if (row.topic?.closed && !isChannelManager(ctx, row)) {
    throw new AppError('forbidden', 'Topic này đã đóng')
  }
  return row.topic?.general ? null : topicId
}

/** Ghi số thứ tự mới nhất của topic. Trả về `false` khi topic đã bị xóa. */
export async function touchTopic(
  tx: Tx,
  conversationId: string,
  topicId: string | null,
  seq: number,
): Promise<boolean> {
  const [touched] = await tx
    .update(topics)
    .set({ lastSeq: seq })
    .where(
      topicId
        ? eq(topics.id, topicId)
        : and(eq(topics.conversationId, conversationId), topics.general),
    )
    .returning({ deletedAt: topics.deletedAt })
  return !touched?.deletedAt
}

/** Cuộc trò chuyện còn việc đang mở ở chế độ Làm việc. */
export async function hasTasks(tx: Tx, conversationId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: topics.id })
    .from(topics)
    .where(and(eq(topics.conversationId, conversationId), topics.task, isNull(topics.deletedAt)))
    .limit(1)
  return row !== undefined
}

export async function insertTopic(tx: Tx, values: typeof topics.$inferInsert) {
  const [row] = await tx.insert(topics).values(values).returning()
  if (!row) throw new Error('Không tạo được topic')
  return toTopic(row, { unread: 0, muted: false })
}

export const saveTopicState = (
  tx: Tx,
  key: { topicId: string; userId: string },
  change: { muted?: boolean; seq?: number },
) => {
  const { muted, seq } = change
  return tx
    .insert(topicStates)
    .values({ ...key, muted, lastReadSeq: seq })
    .onConflictDoUpdate({
      target: [topicStates.topicId, topicStates.userId],
      set: {
        ...(muted === undefined ? {} : { muted }),
        lastReadSeq: sql`greatest(${topicStates.lastReadSeq}, ${seq ?? 0})`,
      },
    })
}

/** Phần riêng của mọi người với topic chứa một tin, dùng khi quyết định báo cho ai. */
export const statesFor = (
  db: Db | Tx,
  { conversationId, topicId }: { conversationId: string; topicId: string | null },
) =>
  db
    .select({
      userId: topicStates.userId,
      muted: topicStates.muted,
      seq: topicStates.lastReadSeq,
    })
    .from(topicStates)
    .innerJoin(topics, eq(topics.id, topicStates.topicId))
    .innerJoin(conversations, eq(conversations.id, topics.conversationId))
    .where(
      and(
        eq(topics.conversationId, conversationId),
        conversations.topicsEnabled,
        topicId ? eq(topics.id, topicId) : topics.general,
      ),
    )

export async function notifyMembers(tx: Tx, conversationId: string) {
  const people = await findMembers(tx, conversationId)
  await notifyConversations(
    tx,
    people.map((person) => person.id),
  )
}
