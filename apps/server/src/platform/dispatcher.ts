import type { EventType } from '@simple/contracts'
import { type Db, outbox, type Tx } from '@simple/db'
import { asc, inArray, isNull } from 'drizzle-orm'

export interface DomainEvent {
  id: string
  type: EventType
  payload: unknown
  traceId: string
}

export type Subscriber = (tx: Tx, events: DomainEvent[]) => Promise<void>

/**
 * Chuyển sự kiện mới cho các bên cần biết, trong cùng giao dịch với việc đánh dấu đã chuyển.
 * Bên nhận chỉ được ghi vào cơ sở dữ liệu ở đây, việc gọi ra ngoài làm sau.
 */
export function dispatchEvents(
  db: Db,
  subscribers: readonly Subscriber[],
  limit = 100,
): Promise<number> {
  return db.transaction(async (tx) => {
    const events = (await tx
      .select({
        id: outbox.id,
        type: outbox.type,
        payload: outbox.payload,
        traceId: outbox.traceId,
      })
      .from(outbox)
      .where(isNull(outbox.dispatchedAt))
      .orderBy(asc(outbox.id))
      .limit(limit)
      .for('update', { skipLocked: true })) as DomainEvent[]
    if (events.length === 0) return 0

    for (const subscriber of subscribers) await subscriber(tx, events)
    const ids = events.map((event) => event.id)
    await tx.update(outbox).set({ dispatchedAt: new Date() }).where(inArray(outbox.id, ids))
    return events.length
  })
}
