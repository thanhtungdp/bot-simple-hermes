import { agentRuns, messageReactions, messages, outbox, runSteps } from '@simple/db'
import { and, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm'
import type { Services } from '../../platform/services'
import { removeFilesOf } from '../files'

const BATCH = 200

/**
 * Xóa hẳn nội dung các tin hết hạn, cùng file, cảm xúc, các bước bot đã làm và bản sao trong hàng
 * đợi sự kiện. Dòng rỗng còn lại giữ chỗ cho số thứ tự.
 */
export async function eraseExpired(services: Services) {
  const { db } = services
  for (;;) {
    const due = await db
      .select({ id: messages.id, runId: messages.runId })
      .from(messages)
      .where(and(lte(messages.expiresAt, new Date()), isNull(messages.erasedAt)))
      .limit(BATCH)
    if (due.length === 0) return
    const ids = due.map(({ id }) => id)
    await removeFilesOf(services, ids)
    await db.transaction(async (tx) => {
      const runIds = due.flatMap(({ runId }) => runId ?? [])
      const runs = tx
        .select({ id: agentRuns.id })
        .from(agentRuns)
        .where(or(inArray(agentRuns.triggerMessageId, ids), inArray(agentRuns.id, runIds)))
      await tx.delete(runSteps).where(inArray(runSteps.runId, runs))
      await tx.delete(messageReactions).where(inArray(messageReactions.messageId, ids))
      await tx
        .delete(outbox)
        .where(
          and(
            isNotNull(outbox.dispatchedAt),
            sql`${outbox.type} = 'message.created'`,
            or(
              inArray(sql`${outbox.payload}->>'id'`, ids),
              inArray(sql`${outbox.payload}->'replyTo'->>'id'`, ids),
            ),
          ),
        )
      await tx
        .update(messages)
        .set({
          text: '',
          mentions: [],
          forwardedFrom: null,
          reviewStatus: null,
          erasedAt: new Date(),
        })
        .where(inArray(messages.id, ids))
    })
  }
}
