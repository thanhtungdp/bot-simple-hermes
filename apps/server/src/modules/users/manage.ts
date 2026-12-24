import { outranks, type Role } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { findActiveUser } from './users.repo'

const tooHigh = () =>
  new AppError('forbidden', 'Bạn chỉ quản lý được người có vai trò thấp hơn mình')

export async function assertCanGrant(ctx: OperationContext, role: Role) {
  const actor = await findActiveUser(ctx.tx, ctx.userId)
  if (!actor || !outranks(actor.role, role)) throw tooHigh()
}

/** Người mà bên gọi được phép quản lý. Khóa dòng để hai thay đổi cùng lúc không đè nhau. */
export async function findManaged(ctx: OperationContext, id: string) {
  const [target] = await ctx.tx.select().from(users).where(eq(users.id, id)).for('update')
  if (!target) throw notFound('người dùng')
  await assertCanGrant(ctx, target.role)
  return target
}
