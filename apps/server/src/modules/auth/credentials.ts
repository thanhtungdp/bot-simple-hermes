import { accounts, type Tx } from '@simple/db'
import { hashPassword } from 'better-auth/crypto'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { MIN_PASSWORD } from './better-auth'

export const Password = z.string().min(MIN_PASSWORD).max(128)
export const LinkToken = z.string().min(1).max(200)

/** Phần thông tin người mới tự điền khi tạo tài khoản từ một link. */
export const NewAccount = z.object({
  token: LinkToken,
  name: z.string().trim().min(1).max(80),
  email: z.email().max(200).toLowerCase(),
  password: Password,
  locale: z.enum(['vi', 'en']),
})

const PROVIDER = 'credential'

export async function addPassword(tx: Tx, userId: string, password: string) {
  await tx.insert(accounts).values({
    userId,
    accountId: userId,
    providerId: PROVIDER,
    password: await hashPassword(password),
  })
}

export async function replacePassword(tx: Tx, userId: string, password: string) {
  await tx
    .delete(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, PROVIDER)))
  await addPassword(tx, userId, password)
}
