import { type Db, oneTimeTokens, type Tx } from '@simple/db'
import { and, eq, gt } from 'drizzle-orm'
import { hashToken, randomToken } from '../../platform/crypto'

const DAY = 86_400_000
type Purpose = (typeof oneTimeTokens.$inferSelect)['purpose']

/** Link dùng một lần trong 24 giờ. Mã đặt sau dấu # để không lọt vào log của máy chủ web. */
async function createLink(db: Db | Tx, publicUrl: string, purpose: Purpose, userId?: string) {
  const token = randomToken()
  await db.insert(oneTimeTokens).values({
    tokenHash: hashToken(token),
    purpose,
    userId,
    expiresAt: new Date(Date.now() + DAY),
  })
  return new URL(`/${purpose}#${token}`, publicUrl).href
}

export const createSetupLink = (db: Db, publicUrl: string) => createLink(db, publicUrl, 'setup')

/** Link mới làm link cũ của cùng người mất hiệu lực. */
export async function createResetLink(tx: Tx, publicUrl: string, userId: string) {
  await tx.delete(oneTimeTokens).where(eq(oneTimeTokens.userId, userId))
  return createLink(tx, publicUrl, 'reset', userId)
}

/** Lấy ra và xóa luôn để không dùng được lần hai. */
export async function takeLink(tx: Tx, purpose: Purpose, token: string) {
  const [row] = await tx
    .delete(oneTimeTokens)
    .where(
      and(
        eq(oneTimeTokens.tokenHash, hashToken(token)),
        eq(oneTimeTokens.purpose, purpose),
        gt(oneTimeTokens.expiresAt, new Date()),
      ),
    )
    .returning()
  return row
}
