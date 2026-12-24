import { createHash } from 'node:crypto'
import { idempotencyKeys, type Tx } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { AppError } from './errors'

export interface IdempotencyClaim {
  actorId: string
  key: string
  operation: string
  input: unknown
}

const hash = (claim: IdempotencyClaim) =>
  createHash('sha256')
    .update(JSON.stringify([claim.operation, claim.input]))
    .digest('hex')

const where = (claim: IdempotencyClaim) =>
  and(eq(idempotencyKeys.actorId, claim.actorId), eq(idempotencyKeys.key, claim.key))

/** Lần gọi trùng đang chạy song song sẽ chờ ở lệnh insert cho tới khi lần đầu xong. */
export async function claimIdempotencyKey(
  tx: Tx,
  claim: IdempotencyClaim,
): Promise<{ response: unknown } | undefined> {
  const requestHash = hash(claim)
  const inserted = await tx
    .insert(idempotencyKeys)
    .values({ actorId: claim.actorId, key: claim.key, requestHash })
    .onConflictDoNothing()
    .returning({ key: idempotencyKeys.key })
  if (inserted.length > 0) return undefined

  const [existing] = await tx.select().from(idempotencyKeys).where(where(claim))
  if (existing?.requestHash !== requestHash) {
    throw new AppError('idempotency_mismatch', 'Mã chống trùng đã dùng cho một yêu cầu khác')
  }
  return { response: existing.response }
}

export async function storeIdempotentResponse(tx: Tx, claim: IdempotencyClaim, response: unknown) {
  await tx.update(idempotencyKeys).set({ response }).where(where(claim))
}
