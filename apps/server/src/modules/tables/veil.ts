import type { DataLevel } from '@simple/contracts'
import {
  type dataBaseGroups,
  dataBases,
  dataFieldRules,
  dataFields,
  dataRowRules,
  dataTableRules,
  dataTables,
  type Tx,
} from '@simple/db'
import { and, eq, inArray, isNull, ne, or } from 'drizzle-orm'
import type { StoredField } from './columns'

type Grant = typeof dataBaseGroups.$inferSelect
export type Reached = DataLevel | 'none'

/** Phần bị che với một người. Bảng và cột không có mặt ở đây thì theo mức của bộ dữ liệu. */
export interface Veil {
  tables: ReadonlyMap<string, Reached>
  /** Chỉ gồm cột bị giữ ở mức thấp hơn bảng của nó. */
  fields: ReadonlyMap<string, 'none' | 'read'>
  /** Những bộ có bảng hoặc cột bị che hay khóa. */
  bases: ReadonlySet<string>
  /** Những bộ có bảng mà người này chỉ thấy một phần dòng. */
  partial: ReadonlySet<string>
}

export const NO_VEIL: Veil = {
  tables: new Map(),
  fields: new Map(),
  bases: new Set(),
  partial: new Set(),
}

const RANK = { none: 0, read: 1, edit: 2 } as const
const best = <T extends Reached>(levels: readonly T[]) =>
  levels.reduce<Reached>((a, b) => (RANK[b] > RANK[a] ? b : a), 'none')

/**
 * Gộp mức của mọi nhóm mà người này ở trong: có một nhóm mở là được xem. Bộ do chính người này tạo
 * thì không bị che gì.
 */
export async function veilOf(tx: Tx, userId: string, grants: readonly Grant[]): Promise<Veil> {
  if (grants.length === 0) return NO_VEIL
  const groupIds = [...new Set(grants.map(({ groupId }) => groupId))]
  const foreign = and(
    isNull(dataTables.deletedAt),
    or(isNull(dataBases.createdBy), ne(dataBases.createdBy, userId)),
  )
  const tableRules = await tx
    .select({ rule: dataTableRules, baseId: dataTables.baseId })
    .from(dataTableRules)
    .innerJoin(dataTables, eq(dataTables.id, dataTableRules.tableId))
    .innerJoin(dataBases, eq(dataBases.id, dataTables.baseId))
    .where(and(foreign, inArray(dataTableRules.groupId, groupIds)))
  const fieldRules = await tx
    .select({ rule: dataFieldRules, tableId: dataTables.id, baseId: dataTables.baseId })
    .from(dataFieldRules)
    .innerJoin(dataFields, eq(dataFields.id, dataFieldRules.fieldId))
    .innerJoin(dataTables, eq(dataTables.id, dataFields.tableId))
    .innerJoin(dataBases, eq(dataBases.id, dataTables.baseId))
    .where(and(foreign, inArray(dataFieldRules.groupId, groupIds)))
  const rowRules = await tx
    .select({ groupId: dataRowRules.groupId, tableId: dataTables.id, baseId: dataTables.baseId })
    .from(dataRowRules)
    .innerJoin(dataTables, eq(dataTables.id, dataRowRules.tableId))
    .innerJoin(dataBases, eq(dataBases.id, dataTables.baseId))
    .where(and(foreign, inArray(dataRowRules.groupId, groupIds)))

  const grantsOf = new Map<string, Grant[]>()
  for (const grant of grants) {
    grantsOf.set(grant.baseId, [...(grantsOf.get(grant.baseId) ?? []), grant])
  }
  const ownLevel = new Map(
    tableRules.map(({ rule }) => [`${rule.tableId} ${rule.groupId}`, rule.level]),
  )
  /** Mức của từng nhóm ở một bảng. */
  const levelsAt = (tableId: string, baseId: string) =>
    (grantsOf.get(baseId) ?? []).map(({ groupId, level }) => ({
      groupId,
      level: ownLevel.get(`${tableId} ${groupId}`) ?? level,
    }))
  const levelAt = (tableId: string, baseId: string) =>
    best(levelsAt(tableId, baseId).map(({ level }) => level))

  const tables = new Map<string, Reached>()
  // Nhóm chỉ được cấp vài bảng thì bảng nào không được nhắc tới cũng phải biết là bị che.
  const narrow = grants.flatMap(({ baseId, level }) => (level === 'none' ? [baseId] : []))
  const theirs =
    narrow.length > 0
      ? await tx
          .select({ id: dataTables.id, baseId: dataTables.baseId })
          .from(dataTables)
          .innerJoin(dataBases, eq(dataBases.id, dataTables.baseId))
          .where(and(foreign, inArray(dataTables.baseId, narrow)))
      : []
  const fields = new Map<string, 'none' | 'read'>()
  const bases = new Set<string>()
  for (const { rule, baseId } of tableRules) {
    const level = levelAt(rule.tableId, baseId)
    tables.set(rule.tableId, level)
    if (RANK[level] < RANK[best((grantsOf.get(baseId) ?? []).map((grant) => grant.level))]) {
      bases.add(baseId)
    }
  }
  for (const { id, baseId } of theirs) {
    tables.set(id, levelAt(id, baseId))
    if (best((grantsOf.get(baseId) ?? []).map(({ level }) => level)) === 'none') bases.add(baseId)
  }
  const held = new Map(
    fieldRules.map(({ rule }) => [`${rule.fieldId} ${rule.groupId}`, rule.level]),
  )
  for (const { rule, tableId, baseId } of fieldRules) {
    const top = levelAt(tableId, baseId)
    const level = best(
      levelsAt(tableId, baseId).map((grant) => {
        const own = held.get(`${rule.fieldId} ${grant.groupId}`)
        return own && RANK[own] < RANK[grant.level] ? own : grant.level
      }),
    )
    if (level === 'edit' || RANK[level] >= RANK[top]) continue
    fields.set(rule.fieldId, level)
    bases.add(baseId)
  }

  // Thấy một phần dòng khi mọi nhóm đang cho người này mức cao nhất ở bảng đều kèm quy tắc.
  const ruled = new Set(rowRules.map(({ tableId, groupId }) => `${tableId} ${groupId}`))
  const partial = new Set(
    rowRules.flatMap(({ tableId, baseId }) => {
      const top = levelAt(tableId, baseId)
      const open = levelsAt(tableId, baseId).some(
        ({ groupId, level }) => level === top && !ruled.has(`${tableId} ${groupId}`),
      )
      return open || top === 'none' ? [] : [baseId]
    }),
  )
  return { tables, fields, bases, partial }
}

/** Phần bị che ở `more` thắng mức của `veil`. */
export const mergeVeils = (veil: Veil, more: Veil): Veil => ({
  tables: new Map([...veil.tables, ...more.tables]),
  fields: new Map([...veil.fields, ...more.fields]),
  bases: new Set([...veil.bases, ...more.bases]),
  partial: veil.partial,
})

/** Cột này bị che, hoặc là công thức tính từ một cột bị che nên nhìn kết quả là suy ra được. */
export const isVeiled = (
  { tables, fields }: Veil,
  { id, tableId, uses = [] }: Pick<StoredField, 'id' | 'tableId' | 'uses'>,
) =>
  [{ id, tableId }, ...uses].some(
    (field) => fields.get(field.id) === 'none' || tables.get(field.tableId) === 'none',
  )
