import type { DataLevel } from '@simple/contracts'
import {
  type Db,
  dataBaseAgents,
  dataBaseGroups,
  dataBases,
  dataRowRules,
  dataTables,
  type Tx,
  users,
} from '@simple/db'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { readsBase } from '../../platform/base-readers'
import { groupsOf } from '../../platform/permissions'

export type BaseRow = typeof dataBases.$inferSelect

/** `build` là đổi cấu trúc: cần sửa được và thấy mọi dòng, vì đổi cột là đụng tới cả bảng. */
export type Need = DataLevel | 'build'

interface Reach {
  level: DataLevel
  /** Có bảng trong bộ mà người này chỉ thấy một phần dòng. */
  partial: boolean
}

const higher = (a: DataLevel | undefined, b: DataLevel): DataLevel => (a === 'edit' ? a : b)

type Grant = typeof dataBaseGroups.$inferSelect

/** Những bộ có bảng mà mọi nhóm đang cho người này vào đều kèm quy tắc xem dòng. */
async function partialBases(tx: Tx, grants: readonly Grant[], levels: ReadonlyMap<string, Reach>) {
  const rules = await tx
    .select({
      tableId: dataRowRules.tableId,
      groupId: dataRowRules.groupId,
      baseId: dataTables.baseId,
    })
    .from(dataRowRules)
    .innerJoin(dataTables, eq(dataTables.id, dataRowRules.tableId))
    .where(
      and(
        isNull(dataTables.deletedAt),
        inArray(
          dataRowRules.groupId,
          grants.map(({ groupId }) => groupId),
        ),
      ),
    )
  const ruled = new Set(rules.map(({ tableId, groupId }) => `${tableId} ${groupId}`))
  return new Set(
    rules.flatMap(({ tableId, baseId }) => {
      const best = levels.get(baseId)?.level
      const open = grants.some(
        (grant) =>
          grant.baseId === baseId &&
          grant.level === best &&
          !ruled.has(`${tableId} ${grant.groupId}`),
      )
      return open ? [] : [baseId]
    }),
  )
}

async function levelsOfUser(tx: Tx, userId: string, bases: readonly BaseRow[]) {
  const levels = new Map<string, Reach>()
  const [user] = await tx
    .select({ role: users.role })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.disabledAt)))
  if (!user) return levels
  for (const base of bases) {
    if (user.role !== 'member' || base.createdBy === userId) {
      levels.set(base.id, { level: 'edit', partial: false })
    }
  }
  if (user.role !== 'member') return levels
  const groupIds = (await groupsOf(tx, userId)).map(({ id }) => id)
  if (groupIds.length === 0) return levels
  const rows = await tx
    .select()
    .from(dataBaseGroups)
    .where(inArray(dataBaseGroups.groupId, groupIds))
  const owned = new Set(levels.keys())
  for (const { baseId, level } of rows) {
    levels.set(baseId, { level: higher(levels.get(baseId)?.level, level), partial: false })
  }
  if (rows.length === 0) return levels
  for (const id of await partialBases(tx, rows, levels)) {
    const reach = levels.get(id)
    if (reach && !owned.has(id)) levels.set(id, { ...reach, partial: true })
  }
  return levels
}

/** Bỏ những bộ chưa cấp cho bot, và bot chỉ được xem thì người hỏi sửa được cũng không giúp gì. */
async function withinBot(tx: Tx, agentId: string, levels: ReadonlyMap<string, Reach>) {
  const rows = await tx.select().from(dataBaseAgents).where(eq(dataBaseAgents.agentId, agentId))
  return new Map(
    rows.flatMap(({ baseId, level }) => {
      const asker = levels.get(baseId)
      return asker ? [[baseId, level === 'read' ? { ...asker, level } : asker] as const] : []
    }),
  )
}

/**
 * Bên đang gọi làm được gì với từng bộ dữ liệu. Chủ sở hữu, quản trị và người tạo luôn được sửa,
 * người khác theo nhóm quyền. Bot chỉ có phần chung giữa bộ được cấp cho nó và quyền của người đang
 * hỏi nó. Đọc lại mỗi lần gọi nên thu quyền là có hiệu lực ngay.
 */
export async function reachableBases(tx: Tx, principal: Principal, baseId?: string) {
  const bases = await tx
    .select()
    .from(dataBases)
    .where(and(isNull(dataBases.deletedAt), baseId ? eq(dataBases.id, baseId) : undefined))
    .orderBy(dataBases.id)
  if (!principal.userId) return []
  let levels = await levelsOfUser(tx, principal.userId, bases)
  if (principal.kind === 'bot') levels = await withinBot(tx, principal.id, levels)
  return bases.flatMap((base) => {
    const reach = levels.get(base.id)
    return reach ? [{ ...base, ...reach }] : []
  })
}

/** Không được xem thì báo "không tìm thấy", để không lộ là bộ dữ liệu có tồn tại. */
export async function requireBase(tx: Tx, principal: Principal, id: string, need: Need) {
  const [base] = await reachableBases(tx, principal, id)
  if (!base) throw notFound('bộ dữ liệu')
  if (need !== 'read' && base.level !== 'edit') {
    throw new AppError('forbidden', `Bạn chỉ được xem bộ ${base.name}`)
  }
  if (need === 'build' && base.partial) {
    throw new AppError(
      'forbidden',
      `Bạn chỉ thấy một phần dòng của bộ ${base.name} nên không đổi được cấu trúc`,
    )
  }
  return base
}

/** Trong những người này, ai xem được bộ dữ liệu. Dùng khi báo thay đổi tới các màn hình đang mở. */
export async function readersAmong(db: Db, baseId: string, userIds: readonly string[]) {
  if (userIds.length === 0) return []
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(dataBases, eq(dataBases.id, baseId))
    .where(and(inArray(users.id, [...userIds]), readsBase(db)))
  return rows.map(({ id }) => id)
}
