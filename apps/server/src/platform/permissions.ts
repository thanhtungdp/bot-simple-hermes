import { PERMISSIONS, type Permission, ROLE_PERMISSIONS, type Role } from '@simple/contracts'
import { type Db, permissionGroupMembers, permissionGroups, type Tx, users } from '@simple/db'
import { and, arrayContains, eq, exists, isNull, or } from 'drizzle-orm'

/** Nhóm mặc định và các nhóm mà người này ở trong. */
export const groupsOf = (db: Db | Tx, userId: string) =>
  db
    .select()
    .from(permissionGroups)
    .where(
      or(
        eq(permissionGroups.isDefault, true),
        exists(
          db
            .select({ id: permissionGroupMembers.userId })
            .from(permissionGroupMembers)
            .where(
              and(
                eq(permissionGroupMembers.groupId, permissionGroups.id),
                eq(permissionGroupMembers.userId, userId),
              ),
            ),
        ),
      ),
    )

/** Đọc lại mỗi lần gọi, nên đổi vai trò hay nhóm quyền có hiệu lực ngay. */
export async function permissionsOf(
  db: Db | Tx,
  { id, role }: { id: string; role: Role },
): Promise<Set<Permission>> {
  const granted = new Set<string>(ROLE_PERMISSIONS[role])
  if (role === 'member') {
    for (const group of await groupsOf(db, id))
      for (const name of group.permissions) granted.add(name)
  }
  return new Set(PERMISSIONS.filter((name) => granted.has(name)))
}

/** Mọi người đang có một quyền, qua vai trò hoặc qua nhóm. */
export async function findUsersWith(db: Db | Tx, permission: Permission): Promise<string[]> {
  const granting = db
    .select({ id: permissionGroups.id })
    .from(permissionGroups)
    .leftJoin(permissionGroupMembers, eq(permissionGroupMembers.groupId, permissionGroups.id))
    .where(
      and(
        arrayContains(permissionGroups.permissions, [permission]),
        or(eq(permissionGroups.isDefault, true), eq(permissionGroupMembers.userId, users.id)),
      ),
    )
  const byRole = (['owner', 'admin', 'member'] as const)
    .filter((role) => ROLE_PERMISSIONS[role].includes(permission))
    .map((role) => eq(users.role, role))
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(isNull(users.disabledAt), or(...byRole, exists(granting))))
  return rows.map(({ id }) => id)
}
