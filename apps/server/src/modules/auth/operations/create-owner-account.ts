import { OK, Ok } from '@simple/contracts'
import { users } from '@simple/db'
import { eq, sql } from 'drizzle-orm'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { createUser } from '../../users'
import { addPassword, NewAccount } from '../credentials'
import { takeLink } from '../one-time-links'

const SETUP_LOCK = 727_002

/** Thao tác nội bộ, chỉ route `/auth/setup` gọi được. Link dùng một lần chính là quyền. */
export const createOwnerAccount = defineOperation({
  name: 'auth.createOwner',
  summary: 'Tạo chủ sở hữu từ link thiết lập',
  kind: 'mutation',
  input: NewAccount,
  output: Ok,
  permission: null,
  handler: async (ctx, { token, password, ...profile }) => {
    await ctx.tx.execute(sql`select pg_advisory_xact_lock(${SETUP_LOCK})`)
    if (!(await takeLink(ctx.tx, 'setup', token))) {
      throw new AppError('forbidden', 'Link thiết lập không đúng hoặc đã hết hạn')
    }
    const [existing] = await ctx.tx.select().from(users).where(eq(users.role, 'owner')).limit(1)
    if (existing) throw new AppError('conflict', 'Bản cài này đã có chủ sở hữu')

    const owner = await createUser(ctx.tx, { ...profile, role: 'owner' })
    await addPassword(ctx.tx, owner.id, password)
    return OK
  },
})
