import type { Permission, PermissionGroup } from '@simple/contracts'
import { permissionGroupMembers, permissionGroups, type Tx, users } from '@simple/db'
import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { usableAgents } from '../../platform/agent-access'
import { notifyConversations, notifyLive } from '../../platform/live'

type GroupRow = typeof permissionGroups.$inferSelect

export async function findGroups(tx: Tx): Promise<PermissionGroup[]> {
  const rows = await tx
    .select()
    .from(permissionGroups)
    .where(isNull(permissionGroups.personId))
    .orderBy(desc(permissionGroups.isDefault), asc(permissionGroups.name))
  const members = await tx.select().from(permissionGroupMembers)
  return rows.map(({ createdAt: _, personId: _person, ...row }) => ({
    ...row,
    permissions: row.permissions as PermissionGroup['permissions'],
    memberIds: members.filter(({ groupId }) => groupId === row.id).map(({ userId }) => userId),
  }))
}

export async function getGroup(tx: Tx, id: string): Promise<GroupRow> {
  const [row] = await tx
    .select()
    .from(permissionGroups)
    .where(and(eq(permissionGroups.id, id), isNull(permissionGroups.personId)))
    .for('update')
  if (!row) throw notFound('nhóm quyền')
  return row
}

/** Không ai cấp được thứ mà chính mình không có, nên nhóm quyền không thành đường leo quyền. */
export async function assertCanHandOut(
  { tx, principal, userId }: OperationContext,
  { permissions, agentIds }: { permissions: readonly string[]; agentIds: readonly string[] },
) {
  if (permissions.some((name) => !principal.permissions.has(name as Permission))) {
    throw new AppError('forbidden', 'Bạn chỉ cấp được những quyền mà mình đang có')
  }
  if (agentIds.length === 0) return
  const usable = new Set((await usableAgents(tx, userId)).map(({ id }) => id))
  if (agentIds.some((id) => !usable.has(id))) {
    throw new AppError('forbidden', 'Bạn chỉ cấp được những bot mà mình đang dùng được')
  }
}

/** Các màn hình đang mở của những người này lấy lại quyền, danh sách bot và cuộc trò chuyện. */
export async function refreshAccess(tx: Tx, userIds: string[]) {
  for (const userId of userIds) await notifyLive(tx, { type: 'access', userId })
  await notifyConversations(tx, userIds)
}

export async function peopleOf(tx: Tx, group: GroupRow): Promise<string[]> {
  if (group.isDefault) {
    const everyone = await tx.select({ id: users.id }).from(users).where(isNull(users.disabledAt))
    return everyone.map(({ id }) => id)
  }
  const rows = await tx
    .select({ id: permissionGroupMembers.userId })
    .from(permissionGroupMembers)
    .where(eq(permissionGroupMembers.groupId, group.id))
  return rows.map(({ id }) => id)
}
