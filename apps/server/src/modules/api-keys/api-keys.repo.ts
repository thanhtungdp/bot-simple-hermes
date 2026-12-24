import type { ApiKey, Permission } from '@simple/contracts'
import { apiKeys, type Db, type Tx } from '@simple/db'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { hashToken, randomToken } from '../../platform/crypto'

type ApiKeyRow = typeof apiKeys.$inferSelect

export const toApiKey = (row: ApiKeyRow): ApiKey => ({
  id: row.id,
  name: row.name,
  prefix: row.prefix,
  permissions: row.permissions as Permission[],
  expiresAt: row.expiresAt?.toISOString() ?? null,
  lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
  revokedAt: row.revokedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
})

/** Chỉ lưu mã băm. Khóa đầy đủ chỉ được trả về đúng một lần tại đây. */
export async function issueApiKey(
  db: Db | Tx,
  input: { userId: string; name: string; permissions: Permission[]; expiresAt?: Date },
) {
  const prefix = randomToken(6).replace(/[-_]/g, 'x')
  const secret = randomToken()
  const [row] = await db
    .insert(apiKeys)
    .values({ ...input, prefix, secretHash: hashToken(secret) })
    .returning()
  if (!row) throw new Error('Không tạo được khóa API')
  return { key: toApiKey(row), token: `simple_${prefix}_${secret}` }
}

export async function findApiKeys(tx: Tx) {
  return (await tx.select().from(apiKeys).orderBy(desc(apiKeys.id))).map(toApiKey)
}

export async function markRevoked(tx: Tx, id: string) {
  const [row] = await tx
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiKeys.id, id), isNull(apiKeys.revokedAt)))
    .returning({ id: apiKeys.id })
  return Boolean(row)
}
