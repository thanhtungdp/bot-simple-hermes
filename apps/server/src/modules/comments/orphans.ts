import { conversations, messages } from '@simple/db'
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import type { Services } from '../../platform/services'
import { removeFilesOf } from '../files'

const BATCH = 100

/** Dòng hoặc bảng đã bị xóa hẳn thì xóa luôn phần bình luận và file trong đó. */
export async function removeOrphanComments(services: Services) {
  const { db } = services
  for (;;) {
    const rooms = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(and(isNotNull(conversations.recordId), isNull(conversations.tableId)))
      .limit(BATCH)
    for (const { id } of rooms) {
      const gone = await db
        .select({ id: messages.id })
        .from(messages)
        .where(eq(messages.conversationId, id))
      await removeFilesOf(
        services,
        gone.map((message) => message.id),
      )
      await db.delete(conversations).where(eq(conversations.id, id))
    }
    if (rooms.length < BATCH) return
  }
}
