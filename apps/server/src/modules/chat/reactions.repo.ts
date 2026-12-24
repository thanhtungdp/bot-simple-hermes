import type { Emoji, Reaction } from '@simple/contracts'
import { agents, type Db, messageReactions, messages, type Tx, users } from '@simple/db'
import { and, asc, eq, gte, inArray, lte, sql } from 'drizzle-orm'
import { notifyLive } from '../../platform/live'

type Row = { messageId: string; emoji: string; id: string; name: string }

function grouped(rows: Row[]) {
  const found = new Map<string, Reaction[]>()
  for (const { messageId, emoji, id, name } of rows) {
    const list = found.get(messageId) ?? []
    const same = list.find((item) => item.emoji === emoji)
    if (same) same.users.push({ id, name })
    else list.push({ emoji: emoji as Emoji, users: [{ id, name }] })
    found.set(messageId, list)
  }
  return found
}

const COLUMNS = {
  messageId: messageReactions.messageId,
  emoji: messageReactions.emoji,
  id: sql<string>`coalesce(${users.id}, ${agents.id})`,
  name: sql<string>`coalesce(${users.name}, ${agents.name})`,
}

export async function reactionsOf(db: Db | Tx, messageIds: string[]) {
  if (messageIds.length === 0) return new Map<string, Reaction[]>()
  const rows = await db
    .select(COLUMNS)
    .from(messageReactions)
    .leftJoin(users, eq(users.id, messageReactions.userId))
    .leftJoin(agents, eq(agents.id, messageReactions.agentId))
    .where(inArray(messageReactions.messageId, messageIds))
    .orderBy(asc(messageReactions.createdAt))
  return grouped(rows)
}

export async function reactionsBetween(
  tx: Tx,
  range: { conversationId: string; fromSeq: number; toSeq?: number | undefined },
) {
  const { conversationId, fromSeq, toSeq } = range
  const rows = await tx
    .select(COLUMNS)
    .from(messageReactions)
    .innerJoin(messages, eq(messages.id, messageReactions.messageId))
    .leftJoin(users, eq(users.id, messageReactions.userId))
    .leftJoin(agents, eq(agents.id, messageReactions.agentId))
    .where(
      and(
        eq(messages.conversationId, conversationId),
        gte(messages.seq, fromSeq),
        toSeq === undefined ? undefined : lte(messages.seq, toSeq),
      ),
    )
    .orderBy(asc(messageReactions.createdAt))
  return grouped(rows)
}

/** Trả về `true` khi thật sự có thay đổi, để bấm lặp không báo thừa. */
export async function setReaction(
  tx: Tx,
  { on, ...key }: { messageId: string; userId: string; emoji: Emoji; on: boolean },
): Promise<boolean> {
  const { messageId, userId, emoji } = key
  const changed = on
    ? await tx
        .insert(messageReactions)
        .values(key)
        .onConflictDoNothing()
        .returning({ emoji: messageReactions.emoji })
    : await tx
        .delete(messageReactions)
        .where(
          and(
            eq(messageReactions.messageId, messageId),
            eq(messageReactions.userId, userId),
            eq(messageReactions.emoji, emoji),
          ),
        )
        .returning({ emoji: messageReactions.emoji })
  return changed.length > 0
}

/** Cảm xúc cho biết bot đang làm tới đâu với một tin. Mỗi bot chỉ giữ một, đặt cái mới thì thay cái cũ. */
export async function setAgentReaction(
  tx: Tx,
  key: { messageId: string; agentId: string },
  emoji: Emoji | null,
) {
  await tx
    .delete(messageReactions)
    .where(
      and(eq(messageReactions.messageId, key.messageId), eq(messageReactions.agentId, key.agentId)),
    )
  if (emoji) await tx.insert(messageReactions).values({ ...key, emoji })
  const [message] = await tx
    .select({ conversationId: messages.conversationId })
    .from(messages)
    .where(eq(messages.id, key.messageId))
  if (message) await notifyLive(tx, { type: 'reactions', ...message, messageId: key.messageId })
}
