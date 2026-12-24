import { boardItems, type Db, users, uuidv7 } from '@simple/db'
import { and, eq, isNull, lte } from 'drizzle-orm'
import { notifyLive } from '../../platform/live'
import { appendEvent } from '../../platform/outbox'
import { appendMessage } from '../chat'

const BATCH = 50

/** Tới giờ thì gửi lời nhắc vào cuộc trò chuyện. Hai Worker cùng chạy cũng chỉ nhắc một lần. */
export function sendReminders(db: Db) {
  return db.transaction(async (tx) => {
    const due = await tx
      .select()
      .from(boardItems)
      .where(
        and(
          eq(boardItems.kind, 'reminder'),
          isNull(boardItems.remindedAt),
          lte(boardItems.dueAt, new Date()),
        ),
      )
      .limit(BATCH)
      .for('update', { skipLocked: true })
    for (const { id, conversationId, text, createdBy } of due) {
      await tx.update(boardItems).set({ remindedAt: new Date() }).where(eq(boardItems.id, id))
      const [author] = createdBy
        ? await tx.select({ name: users.name }).from(users).where(eq(users.id, createdBy))
        : []
      const { message } = await appendMessage(tx, {
        conversationId,
        sender: { kind: 'system', id: null, name: author?.name ?? 'Simple' },
        text: `⏰ ${text}`,
      })
      await appendEvent(tx, 'message.created', message, uuidv7())
      await notifyLive(tx, { type: 'board', conversationId })
    }
  })
}
