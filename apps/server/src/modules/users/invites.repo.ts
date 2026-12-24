import type { GrantableRole } from '@simple/contracts'
import { invites, type Tx, users } from '@simple/db'
import { and, desc, eq, gt } from 'drizzle-orm'
import { hashToken, randomToken } from '../../platform/crypto'

const INVITE_DAYS = 7

const columns = {
  id: invites.id,
  label: invites.label,
  email: invites.email,
  role: invites.role,
  invitedBy: users.name,
  expiresAt: invites.expiresAt,
  createdAt: invites.createdAt,
}
const valid = () => gt(invites.expiresAt, new Date())

/** Chỉ lưu mã băm, link đầy đủ chỉ có ở lần tạo này. */
export async function insertInvite(
  tx: Tx,
  input: { label: string; email: string | null; role: GrantableRole; invitedBy: string },
): Promise<string> {
  const token = randomToken()
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000)
  await tx.insert(invites).values({ ...input, tokenHash: hashToken(token), expiresAt })
  return token
}

export async function findInvites(tx: Tx) {
  const rows = await tx
    .select(columns)
    .from(invites)
    .innerJoin(users, eq(users.id, invites.invitedBy))
    .where(valid())
    .orderBy(desc(invites.id))
  return rows.map((row) => ({
    ...row,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  }))
}

export async function deleteInvite(tx: Tx, id: string) {
  const [row] = await tx.delete(invites).where(eq(invites.id, id)).returning({ id: invites.id })
  return Boolean(row)
}

/** Lấy ra và xóa luôn, nên hai người bấm cùng lúc thì chỉ một người dùng được. */
export async function takeInvite(tx: Tx, token: string) {
  const [row] = await tx
    .delete(invites)
    .where(and(eq(invites.tokenHash, hashToken(token)), valid()))
    .returning()
  return row
}
