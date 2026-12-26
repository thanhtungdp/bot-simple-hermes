import type { RelatedGroup } from '@simple/contracts'
import { dataFields, type Tx } from '@simple/db'
import { and, isNull, sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { loadDirectory, storeOf } from '../tables'
import { openTables, titlesOf } from './links'

const SHOWN = 20

/** Tra ngược các liên kết. Bảng không xem được thì bỏ qua, không lộ là có. */
export async function findRelated(
  tx: Tx,
  principal: Principal,
  { tableId, id }: { tableId: string; id: string },
): Promise<RelatedGroup[]> {
  const fields = await tx
    .select({ id: dataFields.id, tableId: dataFields.tableId })
    .from(dataFields)
    .where(
      and(isNull(dataFields.deletedAt), sql`${dataFields.options}->>'linkTableId' = ${tableId}`),
    )
  const tables = await openTables(
    tx,
    principal,
    fields.map((field) => field.tableId),
  )
  const directory = await loadDirectory(tx)
  const groups: RelatedGroup[] = []
  for (const field of fields) {
    const table = tables.get(field.tableId)
    if (!table || table.hides(field)) continue
    const { rows } = await tx.execute<{ id: string; total: string }>(sql`
      select r.id, count(*) over () as total from data_links l
      join ${storeOf(table.id)} r on r.id = l.from_id and r.deleted_at is null
      where l.to_id = ${id} and l.field_id = ${field.id}
      order by r.seq desc limit ${SHOWN}`)
    if (rows.length === 0) continue
    const ids = rows.map((row) => row.id)
    const titles = await titlesOf(tx, table, ids, directory)
    groups.push({
      tableId: table.id,
      tableName: table.name,
      baseName: table.baseName,
      fieldId: field.id,
      count: Number(rows[0]?.total ?? 0),
      items: ids.map((recordId) => ({ id: recordId, title: titles.get(recordId) ?? '' })),
    })
  }
  return groups
}
