import { auditLog, type Db, dataAutomationRuns, idempotencyKeys, outbox, signIns } from '@simple/db'
import { and, isNotNull, lt } from 'drizzle-orm'
import type { Config } from './config'

const DAY = 86_400_000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY)

/** Xóa sự kiện cũ cũng xóa luôn lịch sử gửi webhook của nó. */
export async function cleanup(db: Db, config: Config) {
  await db.delete(idempotencyKeys).where(lt(idempotencyKeys.createdAt, daysAgo(1)))
  await db
    .delete(outbox)
    .where(and(isNotNull(outbox.dispatchedAt), lt(outbox.createdAt, daysAgo(30))))
  await db.delete(dataAutomationRuns).where(lt(dataAutomationRuns.createdAt, daysAgo(30)))
  await db.delete(auditLog).where(lt(auditLog.createdAt, daysAgo(config.AUDIT_RETENTION_DAYS)))
  await db.delete(signIns).where(lt(signIns.createdAt, daysAgo(config.AUDIT_RETENTION_DAYS)))
}
