import type { DataLevel, GrantLevel } from '@simple/contracts'
import {
  type Db,
  dataBaseAgents,
  dataBaseGroups,
  dataBases,
  type dataTables,
  type Tx,
  users,
} from '@simple/db'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { readsBase } from '../../platform/base-readers'
import { groupsOf } from '../../platform/permissions'
import { seesTable } from '../../platform/row-scope'
import { remembered } from '../../platform/structure'
import { secretVeil } from './sensitivity'
import { mergeVeils, NO_VEIL, type Reached, type Veil, veilOf } from './veil'

export type BaseRow = typeof dataBases.$inferSelect

/** `build` là đổi cấu trúc: cần sửa được và thấy mọi dòng, vì đổi cột là đụng tới cả bảng. */
export type Need = DataLevel | 'build'

export interface Reach {
  level: DataLevel
  /** Có bảng trong bộ mà người này chỉ thấy một phần dòng. */
  partial: boolean
  /** Có bảng hoặc cột trong bộ bị che hay khóa với người này. */
  narrowed: boolean
  veil: Veil
  /** Bot chỉ được xem bộ này, dù người hỏi sửa được. */
  capped?: boolean
}

/** Chỉ được cấp vài bảng thì vẫn vào được bộ, còn từng bảng theo `veil`. */
const higher = (a: DataLevel | undefined, b: GrantLevel): DataLevel =>
  a === 'edit' || b === 'edit' ? 'edit' : 'read'
const WHOLE = { level: 'edit', partial: false, narrowed: false, veil: NO_VEIL } as const

async function levelsOfUser(tx: Tx, userId: string, bases: readonly BaseRow[]) {
  const levels = new Map<string, Reach>()
  const [user] = await tx
    .select({ role: users.role })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.disabledAt)))
  if (!user) return levels
  for (const base of bases) {
    if (user.role !== 'member' || base.createdBy === userId) {
      levels.set(base.id, WHOLE)
    }
  }
  if (user.role !== 'member') return levels
  const groupIds = (await groupsOf(tx, userId)).map(({ id }) => id)
  if (groupIds.length === 0) return levels
  const rows = await tx
    .select()
    .from(dataBaseGroups)
    .where(inArray(dataBaseGroups.groupId, groupIds))
  const veil = await veilOf(tx, userId, rows)
  const owned = new Set(levels.keys())
  // Bộ của chính người này vẫn cần biết phần bị che ở bộ khác, vì công thức đi qua bảng khác được.
  for (const id of owned) levels.set(id, { ...WHOLE, veil })
  for (const { baseId, level } of rows) {
    if (owned.has(baseId)) continue
    levels.set(baseId, {
      level: higher(levels.get(baseId)?.level, level),
      partial: veil.partial.has(baseId),
      narrowed: veil.bases.has(baseId),
      veil,
    })
  }
  return levels
}

/** Che thêm phần gắn nhãn Mật. */
const without = (levels: ReadonlyMap<string, Reach>, secrets: Veil) =>
  new Map(
    [...levels].map(([baseId, reach]) => [
      baseId,
      {
        ...reach,
        narrowed: reach.narrowed || secrets.bases.has(baseId),
        veil: mergeVeils(reach.veil, secrets),
      },
    ]),
  )

/** Bỏ những bộ chưa cấp cho bot, và bot chỉ được xem thì người hỏi sửa được cũng không giúp gì. */
async function withinBot(tx: Tx, agentId: string, levels: ReadonlyMap<string, Reach>) {
  const rows = await tx.select().from(dataBaseAgents).where(eq(dataBaseAgents.agentId, agentId))
  const secrets = await secretVeil(
    tx,
    rows.flatMap(({ baseId, readsSecret }) => (readsSecret ? [baseId] : [])),
  )
  const seen = without(levels, secrets)
  return new Map(
    rows.flatMap(({ baseId, level }) => {
      const asker = seen.get(baseId)
      return asker
        ? [[baseId, level === 'read' ? { ...asker, level, capped: true } : asker] as const]
        : []
    }),
  )
}

/**
 * Bên đang gọi làm được gì với từng bộ dữ liệu. Chủ sở hữu, quản trị và người tạo luôn được sửa,
 * người khác theo nhóm quyền. Bot chỉ có phần chung giữa bộ được cấp cho nó và quyền của người đang
 * hỏi nó. Đọc lại mỗi lần gọi nên thu quyền là có hiệu lực ngay.
 */
export async function reachableBases(tx: Tx, principal: Principal, baseId?: string) {
  const { kind, id, userId, byTool = false } = principal
  const bases = await remembered(tx, `bases ${kind} ${id} ${userId} ${byTool}`, () =>
    readReach(tx, principal),
  )
  return bases.filter((base) => !baseId || base.id === baseId)
}

async function readReach(tx: Tx, principal: Principal) {
  if (!principal.userId) return []
  const bases = await tx
    .select()
    .from(dataBases)
    .where(isNull(dataBases.deletedAt))
    .orderBy(dataBases.id)
  let levels = await levelsOfUser(tx, principal.userId, bases)
  if (principal.kind === 'bot') levels = await withinBot(tx, principal.id, levels)
  else if (principal.byTool) levels = without(levels, await secretVeil(tx))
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
  if (need === 'build' && (base.partial || base.narrowed)) {
    throw new AppError(
      'forbidden',
      `Bạn chỉ thấy một phần của bộ ${base.name} nên không đổi được cấu trúc`,
    )
  }
  return base
}

/** Như trên cho một bảng, tính cả mức riêng của bảng đó. */
export async function requireTable(
  tx: Tx,
  principal: Principal,
  { id, baseId, name }: Pick<typeof dataTables.$inferSelect, 'id' | 'baseId' | 'name'>,
  need: Need,
) {
  const base = await requireBase(tx, principal, baseId, need === 'build' ? need : 'read').catch(
    (error) => {
      throw error instanceof AppError && error.code === 'not_found' ? notFound('bảng') : error
    },
  )
  const level = levelIn(base, id)
  if (level === 'none') throw notFound('bảng')
  if (need !== 'read' && level !== 'edit') {
    throw new AppError('forbidden', `Bạn chỉ được xem bảng ${name}`)
  }
  return { ...base, level }
}

/** Mức ở một bảng của bộ này. Bot chỉ được xem bộ thì bảng nào cũng chỉ xem. */
export function levelIn({ level, veil, capped }: Reach, tableId: string): Reached {
  const own = veil.tables.get(tableId) ?? level
  return capped && own === 'edit' ? 'read' : own
}

/** Trong những người này, ai xem được bảng của bộ dữ liệu. Dùng khi báo thay đổi tới các màn hình đang mở. */
export async function readersAmong(
  db: Db,
  { baseId, tableId }: { baseId: string; tableId: string },
  userIds: readonly string[],
) {
  if (userIds.length === 0) return []
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(dataBases, eq(dataBases.id, baseId))
    .where(and(inArray(users.id, [...userIds]), readsBase(db), seesTable(users.id, tableId)))
  return rows.map(({ id }) => id)
}
