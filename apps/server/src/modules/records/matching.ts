import type { Condition, Filter } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import type { Principal } from '../../kernel/principal'
import { storeOf } from '../tables'
import { findRows, resolveScope, toRecords } from './records.repo'

interface Wanted {
  tableId: string
  filter: Filter
  also?: Condition[]
  /** Chỉ xét các dòng này. Trống là cả bảng. */
  ids?: readonly string[]
  limit: number
  newestFirst?: boolean
}

/** Các dòng khớp bộ lọc, đọc bằng quyền của bên gọi. `count` đếm cả phần quá `limit`. */
export async function matchingRecords(tx: Tx, principal: Principal, wanted: Wanted) {
  const { tableId, filter, also, ids, limit } = wanted
  const { table, context, where } = await resolveScope(tx, principal, { tableId, filter, also })
  const only = ids ? sql` and t.id = any(${sql.param([...ids])}::uuid[])` : sql``
  const order = wanted.newestFirst ? sql`t.seq desc` : sql`t.seq`
  const { rows } = await tx.execute<{ id: string; total: number }>(sql`
    select t.id, count(*) over ()::int as total from ${storeOf(table.id)} t
    where ${where}${only} order by ${order} limit ${limit}`)
  const found = rows.map(({ id }) => id)
  const items = await toRecords(tx, principal, await findRows(tx, table, found), {
    fields: table.fields,
    directory: context.directory,
    format: 'names',
  })
  return { table, items, count: rows[0]?.total ?? 0 }
}
