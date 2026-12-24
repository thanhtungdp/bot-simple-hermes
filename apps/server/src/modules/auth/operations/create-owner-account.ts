import { OK, Ok } from '@simple/contracts'
import { accounts, oneTimeTokens, users } from '@simple/db'
import { hashPassword } from 'better-auth/crypto'
import { and, eq, gt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { hashToken } from '../../../platform/crypto'
import { createOwner } from '../../users'
import { MIN_PASSWORD } from '../better-auth'

const SETUP_LOCK = 727_002

/** Thao tác nội bộ, chỉ route `/auth/setup` gọi được. Link dùng một lần chính là quyền. */
export const createOwnerAccount = defineOperation({
  name: 'auth.createOwner',
  summary: 'Tạo chủ sở hữu từ link thiết lập',
  kind: 'mutation',
  input: z.object({
    token: z.string().min(1).max(200),
    name: z.string().trim().min(1).max(80),
    email: z.email().max(200).toLowerCase(),
    password: z.string().min(MIN_PASSWORD).max(128),
    locale: z.enum(['vi', 'en']),
  }),
  output: Ok,
  permission: null,
  handler: async (ctx, { token, password, ...profile }) => {
    await ctx.tx.execute(sql`select pg_advisory_xact_lock(${SETUP_LOCK})`)
    const [valid] = await ctx.tx
      .delete(oneTimeTokens)
      .where(
        and(
          eq(oneTimeTokens.tokenHash, hashToken(token)),
          eq(oneTimeTokens.purpose, 'setup'),
          gt(oneTimeTokens.expiresAt, new Date()),
        ),
      )
      .returning()
    if (!valid) throw new AppError('forbidden', 'Link thiết lập không đúng hoặc đã hết hạn')
    const [existing] = await ctx.tx.select().from(users).where(eq(users.role, 'owner')).limit(1)
    if (existing) throw new AppError('conflict', 'Bản cài này đã có chủ sở hữu')

    const owner = await createOwner(ctx.tx, profile)
    await ctx.tx.insert(accounts).values({
      userId: owner.id,
      accountId: owner.id,
      providerId: 'credential',
      password: await hashPassword(password),
    })
    return OK
  },
})
