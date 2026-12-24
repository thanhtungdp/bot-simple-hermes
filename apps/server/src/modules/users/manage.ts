import type { Role } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { permissionsOf } from '../../platform/permissions'
import { findActiveUser } from './users.repo'

const RANK = { member: 0, admin: 2, owner: 3 }

/** Thành viên được giao quản lý người dùng đứng trên thành viên thường và dưới quản trị. */
export const rankOf = (role: Role, managesPeople: boolean) =>
  role === 'member' && managesPeople ? 1 : RANK[role]

const tooHigh = () =>
  new AppError('forbidden', 'Bạn chỉ quản lý được người có vai trò thấp hơn mình')

export async function actorRank(ctx: OperationContext) {
  const actor = await findActiveUser(ctx.tx, ctx.userId)
  if (!actor) throw tooHigh()
  return rankOf(actor.role, (await permissionsOf(ctx.tx, actor)).has('users.manage'))
}

export async function assertCanGrant(ctx: OperationContext, role: Role) {
  if ((await actorRank(ctx)) <= rankOf(role, false)) throw tooHigh()
}

/** Người mà bên gọi được phép quản lý. Khóa dòng để hai thay đổi cùng lúc không đè nhau. */
export async function findManaged(ctx: OperationContext, id: string) {
  const [target] = await ctx.tx.select().from(users).where(eq(users.id, id)).for('update')
  if (!target) throw notFound('người dùng')
  const managesPeople = (await permissionsOf(ctx.tx, target)).has('users.manage')
  if ((await actorRank(ctx)) <= rankOf(target.role, managesPeople)) throw tooHigh()
  return target
}
