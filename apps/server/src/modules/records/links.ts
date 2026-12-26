import type { LinkedRecord } from '@simple/contracts'
import { dataTables, type Tx } from '@simple/db'
import { and, inArray, isNull, sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import {
  columnOf,
  type Directory,
  displayValue,
  findFields,
  reachableBases,
  type StoredField,
  type StoredValue,
  storeOf,
} from '../tables'

export interface OpenTable {
  id: string
  name: string
  baseName: string
  primary: StoredField
}

/** Trong những bảng này, bảng nào còn đó và người gọi xem được. */
export async function openTables(tx: Tx, principal: Principal, tableIds: readonly string[]) {
  const found = new Map<string, OpenTable>()
  if (tableIds.length === 0) return found
  const bases = new Map((await reachableBases(tx, principal)).map((base) => [base.id, base]))
  const rows = await tx
    .select()
    .from(dataTables)
    .where(and(inArray(dataTables.id, [...new Set(tableIds)]), isNull(dataTables.deletedAt)))
  const fields = await findFields(
    tx,
    rows.map(({ id }) => id),
  )
  for (const { id, name, baseId } of rows) {
    const base = bases.get(baseId)
    const primary = fields.find(({ tableId }) => tableId === id)
    if (base && primary) found.set(id, { id, name, baseName: base.name, primary })
  }
  return found
}

/** Tên của từng dòng. Dòng đã xóa thì không có mặt. */
export async function titlesOf(
  tx: Tx,
  { id, primary }: Pick<OpenTable, 'id' | 'primary'>,
  recordIds: readonly string[],
  directory: Directory,
): Promise<Map<string, string>> {
  if (recordIds.length === 0) return new Map()
  const { rows } = await tx.execute<{ id: string; title: StoredValue }>(sql`
    select id, ${columnOf(primary)} as title from ${storeOf(id)}
    where id = any(${sql.param([...recordIds])}::uuid[]) and deleted_at is null`)
  return new Map(rows.map((row) => [row.id, displayValue(primary, row.title, directory)]))
}

/** Mã các dòng được nối, theo cột rồi theo dòng. */
export async function linkedIds(
  tx: Tx,
  fields: readonly StoredField[],
  recordIds: readonly string[],
): Promise<Map<string, Map<string, string[]>>> {
  const found = new Map<string, Map<string, string[]>>()
  const links = fields.filter(({ type }) => type === 'link')
  if (links.length === 0 || recordIds.length === 0) return found
  const { rows } = await tx.execute<{ field_id: string; from_id: string; to_id: string }>(sql`
    select field_id, from_id, to_id from data_links
    where field_id = any(${sql.param(links.map(({ id }) => id))}::uuid[])
      and from_id = any(${sql.param([...recordIds])}::uuid[])
    order by position`)
  for (const row of rows) {
    const byRecord = found.get(row.field_id) ?? new Map<string, string[]>()
    byRecord.set(row.from_id, [...(byRecord.get(row.from_id) ?? []), row.to_id])
    found.set(row.field_id, byRecord)
  }
  return found
}

/** Như trên nhưng kèm tên. Bảng không xem được thì chỉ có mã, không lộ tên. */
export async function linkedRecords(
  tx: Tx,
  principal: Principal,
  fields: readonly StoredField[],
  recordIds: readonly string[],
  directory: Directory,
): Promise<Map<string, Map<string, LinkedRecord[]>>> {
  const ids = await linkedIds(tx, fields, recordIds)
  const found = new Map<string, Map<string, LinkedRecord[]>>()
  if (ids.size === 0) return found
  const links = fields.filter((field) => ids.has(field.id))
  const tables = await openTables(
    tx,
    principal,
    links.flatMap(({ linkTableId }) => linkTableId ?? []),
  )
  for (const field of links) {
    const byRecord = ids.get(field.id) ?? new Map<string, string[]>()
    const table = tables.get(field.linkTableId ?? '')
    const wanted = [...new Set([...byRecord.values()].flat())]
    const titles = table && (await titlesOf(tx, table, wanted, directory))
    const records = new Map<string, LinkedRecord[]>()
    for (const [recordId, linked] of byRecord) {
      records.set(
        recordId,
        titles
          ? linked.flatMap((id) => {
              const title = titles.get(id)
              return title === undefined ? [] : [{ id, title }]
            })
          : linked.map((id) => ({ id, title: null })),
      )
    }
    found.set(field.id, records)
  }
  return found
}
