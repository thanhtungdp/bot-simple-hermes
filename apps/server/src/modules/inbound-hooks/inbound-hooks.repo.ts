import type { InboundHook } from '@simple/contracts'
import { type Db, inboundHooks, type Tx } from '@simple/db'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { hashToken, randomToken } from '../../platform/crypto'

export const toInboundHook = (row: typeof inboundHooks.$inferSelect): InboundHook => ({
  id: row.id,
  conversationId: row.conversationId,
  name: row.name,
  revokedAt: row.revokedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
})

export async function insertHook(
  tx: Tx,
  input: { conversationId: string; name: string; createdBy: string },
) {
  const token = randomToken()
  const [row] = await tx
    .insert(inboundHooks)
    .values({ ...input, tokenHash: hashToken(token) })
    .returning()
  if (!row) throw new Error('Không tạo được link nhận webhook')
  return { hook: toInboundHook(row), token }
}

export async function findHooks(tx: Tx, conversationId: string) {
  const rows = await tx
    .select()
    .from(inboundHooks)
    .where(eq(inboundHooks.conversationId, conversationId))
    .orderBy(desc(inboundHooks.id))
  return rows.map(toInboundHook)
}

export async function findActiveHook(db: Db | Tx, by: { token: string } | { id: string }) {
  const match =
    'id' in by ? eq(inboundHooks.id, by.id) : eq(inboundHooks.tokenHash, hashToken(by.token))
  const [row] = await db
    .select()
    .from(inboundHooks)
    .where(and(match, isNull(inboundHooks.revokedAt)))
  return row
}

export async function markHookRevoked(tx: Tx, id: string) {
  await tx.update(inboundHooks).set({ revokedAt: new Date() }).where(eq(inboundHooks.id, id))
}
