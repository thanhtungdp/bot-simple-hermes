import type { DataLevel } from '@simple/contracts'
import {
  type Db,
  dataBaseAgents,
  dataBaseGroups,
  dataBases,
  permissionGroupMembers,
  permissionGroups,
  type Tx,
  users,
} from '@simple/db'
import { and, eq, exists, inArray, isNull, or } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { groupsOf } from '../../platform/permissions'

export type BaseRow = typeof dataBases.$inferSelect

const higher = (a: DataLevel | undefined, b: DataLevel): DataLevel => (a === 'edit' ? a : b)

async function levelsOfUser(tx: Tx, userId: string, bases: readonly BaseRow[]) {
  const levels = new Map<string, DataLevel>()
  const [user] = await tx
    .select({ role: users.role })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.disabledAt)))
  if (!user) return levels
  for (const base of bases) {
    if (user.role !== 'member' || base.createdBy === userId) levels.set(base.id, 'edit')
  }
  if (user.role !== 'member') return levels
  const groupIds = (await groupsOf(tx, userId)).map(({ id }) => id)
  if (groupIds.length === 0) return levels
  const rows = await tx
    .select()
    .from(dataBaseGroups)
    .where(inArray(dataBaseGroups.groupId, groupIds))
  for (const { baseId, level } of rows) levels.set(baseId, higher(levels.get(baseId), level))
  return levels
}

/**
 * Bên đang gọi làm được gì với từng bộ dữ liệu. Chủ sở hữu, quản trị và người tạo luôn được sửa,
 * người khác theo nhóm quyền, bot theo phần cấp riêng cho nó. Đọc lại mỗi lần gọi nên thu quyền là
 * có hiệu lực ngay.
 */
export async function reachableBases(tx: Tx, principal: Principal, baseId?: string) {
  const bases = await tx
    .select()
    .from(dataBases)
    .where(and(isNull(dataBases.deletedAt), baseId ? eq(dataBases.id, baseId) : undefined))
    .orderBy(dataBases.id)
  let levels = new Map<string, DataLevel>()
  if (principal.kind === 'bot') {
    const rows = await tx
      .select()
      .from(dataBaseAgents)
      .where(eq(dataBaseAgents.agentId, principal.id))
    levels = new Map(rows.map(({ baseId: id, level }) => [id, level]))
  } else if (principal.userId) levels = await levelsOfUser(tx, principal.userId, bases)
  return bases.flatMap((base) => {
    const level = levels.get(base.id)
    return level ? [{ ...base, level }] : []
  })
}

/** Không được xem thì báo "không tìm thấy", để không lộ là bộ dữ liệu có tồn tại. */
export async function requireBase(tx: Tx, principal: Principal, id: string, need: DataLevel) {
  const [base] = await reachableBases(tx, principal, id)
  if (!base) throw notFound('bộ dữ liệu')
  if (need === 'edit' && base.level !== 'edit') {
    throw new AppError('forbidden', `Bạn chỉ được xem bộ ${base.name}`)
  }
  return base
}

/** Trong những người này, ai xem được bộ dữ liệu. Dùng khi báo thay đổi tới các màn hình đang mở. */
export async function readersAmong(db: Db, baseId: string, userIds: readonly string[]) {
  if (userIds.length === 0) return []
  const byGroup = db
    .select({ id: dataBaseGroups.groupId })
    .from(dataBaseGroups)
    .innerJoin(permissionGroups, eq(permissionGroups.id, dataBaseGroups.groupId))
    .leftJoin(permissionGroupMembers, eq(permissionGroupMembers.groupId, permissionGroups.id))
    .where(
      and(
        eq(dataBaseGroups.baseId, baseId),
        or(eq(permissionGroups.isDefault, true), eq(permissionGroupMembers.userId, users.id)),
      ),
    )
  const created = db
    .select({ id: dataBases.id })
    .from(dataBases)
    .where(and(eq(dataBases.id, baseId), eq(dataBases.createdBy, users.id)))
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        inArray(users.id, [...userIds]),
        or(inArray(users.role, ['owner', 'admin']), exists(byGroup), exists(created)),
      ),
    )
  return rows.map(({ id }) => id)
}
