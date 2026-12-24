import type { EventPayload, EventType } from '@simple/contracts'
import { outbox, type Tx, uuidv7 } from '@simple/db'
import { sql } from 'drizzle-orm'

export const EVENTS_CHANNEL = 'simple_events'

/** Lời báo NOTIFY chỉ phát ra khi giao dịch thành công, nên người nghe luôn đọc được sự kiện. */
export async function appendEvent<T extends EventType>(
  tx: Tx,
  type: T,
  payload: EventPayload<T>,
  traceId: string,
): Promise<string> {
  const id = uuidv7()
  await tx.insert(outbox).values({ id, type, payload, traceId })
  await tx.execute(sql`select pg_notify(${EVENTS_CHANNEL}, ${id})`)
  return id
}
