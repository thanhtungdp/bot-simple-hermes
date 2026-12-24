import type { Emoji, Reaction } from '@simple/contracts'
import { type Db, messageReactions, messages, type Tx, users } from '@simple/db'
import { and, asc, eq, gte, inArray } from 'drizzle-orm'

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
  id: users.id,
  name: users.name,
}

export async function reactionsOf(db: Db | Tx, messageIds: string[]) {
  if (messageIds.length === 0) return new Map<string, Reaction[]>()
  const rows = await db
    .select(COLUMNS)
    .from(messageReactions)
    .innerJoin(users, eq(users.id, messageReactions.userId))
    .where(inArray(messageReactions.messageId, messageIds))
    .orderBy(asc(messageReactions.createdAt))
  return grouped(rows)
}

export async function reactionsSince(tx: Tx, conversationId: string, fromSeq: number) {
  const rows = await tx
    .select(COLUMNS)
    .from(messageReactions)
    .innerJoin(messages, eq(messages.id, messageReactions.messageId))
    .innerJoin(users, eq(users.id, messageReactions.userId))
    .where(and(eq(messages.conversationId, conversationId), gte(messages.seq, fromSeq)))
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
