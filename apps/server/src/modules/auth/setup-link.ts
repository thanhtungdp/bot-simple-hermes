import { type Db, oneTimeTokens } from '@simple/db'
import { hashToken, randomToken } from '../../platform/crypto'

const HOUR = 3_600_000

export async function createSetupLink(db: Db, publicUrl: string): Promise<string> {
  const token = randomToken()
  await db.insert(oneTimeTokens).values({
    tokenHash: hashToken(token),
    purpose: 'setup',
    expiresAt: new Date(Date.now() + 24 * HOUR),
  })
  // Đặt sau dấu # để mã không lọt vào log của máy chủ web.
  return new URL(`/setup#${token}`, publicUrl).href
}
