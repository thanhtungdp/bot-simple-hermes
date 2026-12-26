import type { Account, Role } from '@simple/contracts'
import { agentUsers, permissionGroupMembers, permissionGroups, users } from '@simple/db'
import { and, asc, eq, isNull } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { findUsersWith } from '../../platform/permissions'
import { actorRank, rankOf } from './manage'

/** Danh bạ nhìn từ phía người quản lý, kèm nhóm quyền và ai quản lý được ai. */
export async function findAccounts(ctx: OperationContext, id?: string): Promise<Account[]> {
  const { tx } = ctx
  const rows = await tx
    .select()
    .from(users)
    .where(id ? eq(users.id, id) : undefined)
    .orderBy(asc(users.createdAt))
  const memberships = await tx
    .select({ userId: permissionGroupMembers.userId, groupId: permissionGroups.id })
    .from(permissionGroupMembers)
    .innerJoin(permissionGroups, eq(permissionGroups.id, permissionGroupMembers.groupId))
    .where(
      and(
        isNull(permissionGroups.personId),
        id ? eq(permissionGroupMembers.userId, id) : undefined,
      ),
    )
    .orderBy(asc(permissionGroups.name))
  const grants = await tx
    .select()
    .from(agentUsers)
    .where(id ? eq(agentUsers.userId, id) : undefined)
  const managers = new Set(await findUsersWith(tx, 'users.manage'))
  const rank = await actorRank(ctx)
  return rows.map((row) => ({
    ...row,
    avatar: row.image,
    groupIds: memberships.filter(({ userId }) => userId === row.id).map(({ groupId }) => groupId),
    agentIds: grants.filter(({ userId }) => userId === row.id).map(({ agentId }) => agentId),
    manageable: rank > rankOf(row.role, managers.has(row.id)),
    disabledAt: row.disabledAt?.toISOString() ?? null,
    lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }))
}

export async function getAccount(ctx: OperationContext, id: string) {
  const [account] = await findAccounts(ctx, id)
  if (!account) throw notFound('người dùng')
  return account
}

export async function updateAccount(
  ctx: OperationContext,
  id: string,
  change: { role?: Role; disabledAt?: Date | null },
) {
  await ctx.tx.update(users).set(change).where(eq(users.id, id))
  return getAccount(ctx, id)
}
