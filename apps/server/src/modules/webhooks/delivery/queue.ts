import type { Db, Tx } from '@simple/db'
import { outbox, webhookDeliveries, webhooks } from '@simple/db'
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm'
import { notFound } from '../../../kernel/errors'
import { EVENTS_CHANNEL } from '../../../platform/outbox'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** Lịch gửi lại gợi ý của Standard Webhooks, tổng cộng khoảng 3 ngày. */
export const RETRY_DELAYS_MS = [
  5_000,
  5 * MINUTE,
  30 * MINUTE,
  2 * HOUR,
  5 * HOUR,
  10 * HOUR,
  14 * HOUR,
  20 * HOUR,
  24 * HOUR,
]

/** Dài hơn thời gian chờ tối đa của một lượt gửi, để hai Worker không gửi chồng nhau. */
const LEASE_MS = MINUTE

const wakeWorker = (tx: Tx) => tx.execute(sql`select pg_notify(${EVENTS_CHANNEL}, '')`)

export async function queueDelivery(
  tx: Tx,
  input: { webhookId: string; eventId: string; eventType: string },
) {
  const [row] = await tx
    .insert(webhookDeliveries)
    .values({ ...input, nextAttemptAt: new Date() })
    .returning()
  if (!row) throw new Error('Không tạo được lượt gửi')
  return row
}

export async function requeueDelivery(tx: Tx, id: string) {
  const [row] = await tx
    .update(webhookDeliveries)
    .set({ status: 'pending', attempts: 0, nextAttemptAt: new Date(), deliveredAt: null })
    .where(eq(webhookDeliveries.id, id))
    .returning()
  if (!row) throw notFound('lượt gửi')
  await wakeWorker(tx)
  return row
}

/** Chia sự kiện mới thành từng lượt gửi. Trả về số sự kiện đã xử lý. */
export function fanOut(db: Db, limit = 100): Promise<number> {
  return db.transaction(async (tx) => {
    const events = await tx
      .select({ id: outbox.id, type: outbox.type })
      .from(outbox)
      .where(isNull(outbox.dispatchedAt))
      .orderBy(asc(outbox.id))
      .limit(limit)
      .for('update', { skipLocked: true })
    if (events.length === 0) return 0

    const targets = await tx
      .select({ id: webhooks.id, events: webhooks.events })
      .from(webhooks)
      .where(eq(webhooks.enabled, true))
    const now = new Date()
    const rows = events
      // webhook.test chỉ gửi tới đúng webhook được bấm thử, và đã được xếp hàng lúc bấm.
      .filter((event) => event.type !== 'webhook.test')
      .flatMap((event) =>
        targets
          .filter((target) => target.events.includes(event.type))
          .map((target) => ({
            webhookId: target.id,
            eventId: event.id,
            eventType: event.type,
            nextAttemptAt: now,
          })),
      )
    if (rows.length > 0) await tx.insert(webhookDeliveries).values(rows).onConflictDoNothing()

    const ids = events.map((event) => event.id)
    await tx.update(outbox).set({ dispatchedAt: now }).where(inArray(outbox.id, ids))
    return events.length
  })
}

export type ClaimedDelivery = Awaited<ReturnType<typeof claimDue>>[number]

export async function claimDue(db: Db, limit = 20) {
  const due = db
    .select({ id: webhookDeliveries.id })
    .from(webhookDeliveries)
    .where(
      and(
        eq(webhookDeliveries.status, 'pending'),
        lte(webhookDeliveries.nextAttemptAt, new Date()),
      ),
    )
    .orderBy(asc(webhookDeliveries.nextAttemptAt))
    .limit(limit)
    .for('update', { skipLocked: true })

  const claimed = await db
    .update(webhookDeliveries)
    .set({
      attempts: sql`${webhookDeliveries.attempts} + 1`,
      nextAttemptAt: new Date(Date.now() + LEASE_MS),
    })
    .where(inArray(webhookDeliveries.id, due))
    .returning({ id: webhookDeliveries.id })
  if (claimed.length === 0) return []

  return db
    .select({ delivery: webhookDeliveries, webhook: webhooks, event: outbox })
    .from(webhookDeliveries)
    .innerJoin(webhooks, eq(webhooks.id, webhookDeliveries.webhookId))
    .innerJoin(outbox, eq(outbox.id, webhookDeliveries.eventId))
    .where(
      inArray(
        webhookDeliveries.id,
        claimed.map((row) => row.id),
      ),
    )
}
