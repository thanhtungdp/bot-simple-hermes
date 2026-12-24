import { type Permission, ROLE_PERMISSIONS } from '@simple/contracts'
import { apiKeys, users } from '@simple/db'
import { and, eq, gt, isNull, lt, or } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { hashToken, safeEqual } from '../../platform/crypto'
import type { Services } from '../../platform/services'

const TOKEN = /^simple_([A-Za-z0-9]{8})_([\w-]{43})$/

/**
 * Quyền thực tế là phần chung giữa quyền của khóa và quyền hiện tại của chủ khóa,
 * nên hạ quyền hay khóa tài khoản có hiệu lực ngay với mọi khóa người đó đã tạo.
 */
export async function authenticateApiKey(
  { db }: Services,
  token: string,
): Promise<Principal | null> {
  const [, prefix, secret] = TOKEN.exec(token) ?? []
  if (!prefix || !secret) return null

  const now = new Date()
  const [row] = await db
    .select({ key: apiKeys, user: users })
    .from(apiKeys)
    .innerJoin(users, eq(users.id, apiKeys.userId))
    .where(
      and(
        eq(apiKeys.prefix, prefix),
        isNull(apiKeys.revokedAt),
        isNull(users.disabledAt),
        or(isNull(apiKeys.expiresAt), gt(apiKeys.expiresAt, now)),
      ),
    )
  if (!row || !safeEqual(row.key.secretHash, hashToken(secret))) return null

  const minuteAgo = new Date(now.getTime() - 60_000)
  if (!row.key.lastUsedAt || row.key.lastUsedAt < minuteAgo) {
    await db
      .update(apiKeys)
      .set({ lastUsedAt: now })
      .where(
        and(
          eq(apiKeys.id, row.key.id),
          or(isNull(apiKeys.lastUsedAt), lt(apiKeys.lastUsedAt, minuteAgo)),
        ),
      )
  }

  const granted = new Set(row.key.permissions as Permission[])
  return {
    kind: 'apiKey',
    id: row.key.id,
    userId: row.user.id,
    name: row.user.name,
    permissions: new Set(ROLE_PERMISSIONS[row.user.role].filter((p) => granted.has(p))),
  }
}
