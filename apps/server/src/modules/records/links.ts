import type { LinkedRecord } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { aliveRows } from '../../platform/row-scope'
import {
  columnOf,
  type Directory,
  displayValue,
  findField,
  findFields,
  isJoined,
  isTextual,
  isVeiled,
  type LoadedTable,
  levelIn,
  linkTitle,
  openTableRows,
  reachableBases,
  type StoredField,
  type StoredValue,
  storeOf,
} from '../tables'
import { autoSeqs, likePattern } from './filters'

export interface OpenTable {
  id: string
  name: string
  baseName: string
  primary: StoredField
  /** Cột này của bảng bị che với người gọi. */
  hides: (field: Pick<StoredField, 'id' | 'tableId'>) => boolean
}

/** Trong những bảng này, bảng nào còn đó và người gọi xem được. */
export async function openTables(tx: Tx, principal: Principal, tableIds: readonly string[]) {
  const found = new Map<string, OpenTable>()
  if (tableIds.length === 0) return found
  const bases = new Map((await reachableBases(tx, principal)).map((base) => [base.id, base]))
  const rows = await openTableRows(tx, [...new Set(tableIds)])
  const fields = await findFields(
    tx,
    rows.map(({ id }) => id),
  )
  for (const { id, name, baseId } of rows) {
    const base = bases.get(baseId)
    const primary = fields.find(({ tableId }) => tableId === id)
    if (!base || !primary || levelIn(base, id) === 'none') continue
    found.set(id, {
      id,
      name,
      baseName: base.name,
      primary,
      hides: (field) => isVeiled(base.veil, field),
    })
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

/** Tên dòng được nối cho các cột liên kết dùng để sắp xếp. Bảng kia không xem được thì tên là trống. */
export async function titlesFor(
  tx: Tx,
  principal: Principal,
  { fields }: Pick<LoadedTable, 'fields'>,
  sorts: readonly { field: string }[],
): Promise<Map<string, StoredField>> {
  const links = sorts.flatMap(({ field: ref }) => {
    const field = findField(fields, ref)
    return field.type === 'link' ? [field] : []
  })
  const ids = links.flatMap(({ linkTableId }) => linkTableId ?? [])
  const tables =
    ids.length > 0 ? await openTables(tx, principal, ids) : new Map<string, OpenTable>()
  return new Map(
    links.map((link) => [link.id, linkTitle(link, tables.get(link.linkTableId ?? '')?.primary)]),
  )
}

/** Nhiều hơn mức này thì chữ tìm quá chung, chỉ lấy phần đầu để vẫn nhanh. */
const MAX_TARGETS = 200
const MAX_SOURCES = 5_000

/** Tìm "Đại Phát" ở bảng đơn hàng phải ra các đơn nối tới khách Đại Phát. Trả về mã các dòng đó. */
export async function recordsLinkedTo(
  tx: Tx,
  principal: Principal,
  fields: readonly StoredField[],
  words: readonly string[],
): Promise<string[]> {
  const links = fields.filter(({ type }) => type === 'link')
  if (links.length === 0 || words.length === 0) return []
  const tables = await openTables(
    tx,
    principal,
    links.flatMap(({ linkTableId }) => linkTableId ?? []),
  )
  const found: string[] = []
  for (const field of links) {
    const table = tables.get(field.linkTableId ?? '')
    const auto = table?.primary.auto
    if (table && auto) {
      const [seq] = words.length === 1 ? autoSeqs([table.primary], words[0] ?? '') : []
      if (seq === undefined) continue
      const { rows } = await tx.execute<{ from_id: string }>(sql`
        select from_id from data_links where field_id = ${field.id}
          and to_id = (select id from ${storeOf(table.id)} where seq = ${seq}) limit ${MAX_SOURCES}`)
      found.push(...rows.map(({ from_id }) => from_id))
      continue
    }
    if (!table || !isTextual(table.primary)) continue
    const title = columnOf(table.primary)
    const matches = words.map(likePattern).map(
      // Chỉ xét tên dòng, là chữ người dùng thấy trong ô liên kết.
      (pattern) => sql`search like ${pattern} and simple_search_key(${title}) like ${pattern}`,
    )
    const { rows } = await tx.execute<{ from_id: string }>(sql`
      with target as materialized (
        select id from ${storeOf(table.id)}
        where deleted_at is null and ${sql.join(matches, sql` and `)} limit ${MAX_TARGETS})
      select from_id from data_links
      where field_id = ${field.id} and to_id in (select id from target) limit ${MAX_SOURCES}`)
    found.push(...rows.map(({ from_id }) => from_id))
  }
  return [...new Set(found)]
}

/** Mã các dòng hoặc file được nối, theo cột rồi theo dòng. */
export async function linkedIds(
  tx: Tx,
  fields: readonly StoredField[],
  recordIds: readonly string[],
): Promise<Map<string, Map<string, string[]>>> {
  const found = new Map<string, Map<string, string[]>>()
  const links = fields.filter(({ type }) => isJoined(type))
  if (links.length === 0 || recordIds.length === 0) return found
  const { rows } = await tx.execute<{ field_id: string; from_id: string; to_id: string }>(sql`
    select field_id, from_id, to_id from data_links
    where field_id = any(${sql.param(links.map(({ id }) => id))}::uuid[])
      and from_id = any(${sql.param([...recordIds])}::uuid[])
    order by position`)
  for (const row of rows) {
    const byRecord = found.get(row.field_id) ?? new Map<string, string[]>()
    const linked = byRecord.get(row.from_id)
    if (linked) linked.push(row.to_id)
    else byRecord.set(row.from_id, [row.to_id])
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
  const ids = await linkedIds(
    tx,
    fields.filter(({ type }) => type === 'link'),
    recordIds,
  )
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
    // Không ra tên thì hoặc đã xóa, hoặc là dòng người này không được xem.
    const nameless = titles ? wanted.filter((id) => !titles.has(id)) : []
    const hidden = table && (await aliveRows(tx, table.id, nameless))
    const records = new Map<string, LinkedRecord[]>()
    for (const [recordId, linked] of byRecord) {
      records.set(
        recordId,
        titles
          ? linked.flatMap((id): LinkedRecord[] => {
              const title = titles.get(id)
              if (title !== undefined) return [{ id, title }]
              return hidden?.has(id) ? [{ id, title: null }] : []
            })
          : linked.map((id) => ({ id, title: null })),
      )
    }
    found.set(field.id, records)
  }
  return found
}
