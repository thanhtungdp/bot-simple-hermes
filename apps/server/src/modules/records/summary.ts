import {
  kindOf,
  type RecordSummary,
  type RecordSummaryQuery,
  type SummaryRow,
} from '@simple/contracts'
import type { Tx } from '@simple/db'
import { type SQL, sql } from 'drizzle-orm'
import { PgDialect } from 'drizzle-orm/pg-core'
import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { columnOf, type Directory, displayValue, findField, type StoredField } from '../tables'
import { liftOf } from './heavy'
import { openTables, titlesOf } from './links'
import { resolveScope } from './records.repo'

const MAX_GROUPS = 200
/** Nhiều người cùng mở một bảng lớn thì dùng chung một lần đếm. */
const FRESH_MS = 2_000
/** Phép cộng nặng, như công thức đi qua bảng khác, thì nghỉ lâu gấp chừng này lần. */
const COOL = 5
const MAX_CACHED = 500

export type Raw = { count: string } & Record<string, string | null>
const recent = new Map<string, { until: number; rows: Raw[] }>()

export async function cached(tx: Tx, statement: SQL, viewer: string | null): Promise<Raw[]> {
  const { sql: text, params } = new PgDialect().sqlToQuery(statement)
  const key = JSON.stringify([viewer, text, params])
  const known = recent.get(key)
  if (known && Date.now() < known.until) return known.rows
  const started = Date.now()
  const { rows } = await tx.execute<Raw>(statement)
  const took = Date.now() - started
  // Đếm nhanh thì không cần nhớ, để người vừa sửa thấy số mới ngay.
  if (took > 50) {
    if (recent.size >= MAX_CACHED) recent.clear()
    recent.set(key, { until: Date.now() + Math.max(FRESH_MS, took * COOL), rows })
  }
  return rows
}

const GROUPABLE = ['select', 'person', 'check', 'date', 'link']
const ORDER = { count: 'count desc', value: 'm0 desc nulls last', key: 'key desc nulls last' }

const groupKey = (field: StoredField, unit: string) => {
  if (field.type === 'link') return sql`g.to_id`
  return kindOf(field) === 'date'
    ? sql`date_trunc(${sql.raw(`'${unit}'`)}, ${columnOf(field, 't.')})::date`
    : columnOf(field, 't.')
}

/** Tên các dòng được nối. Bảng kia không xem được thì không lộ tên. */
async function linkTitles(
  tx: Tx,
  principal: Principal,
  field: StoredField,
  rows: readonly Raw[],
  directory: Directory,
) {
  if (field.type !== 'link' || !field.linkTableId) return undefined
  const table = (await openTables(tx, principal, [field.linkTableId])).get(field.linkTableId)
  const ids = rows.flatMap(({ key }) => key ?? [])
  return table && titlesOf(tx, table, ids, directory)
}

export async function summarize(
  tx: Tx,
  principal: Principal,
  input: RecordSummaryQuery,
): Promise<RecordSummary> {
  const scope = await resolveScope(tx, principal, input)
  const { table, context } = scope
  const heavy = liftOf(scope)
  const measures = (input.measures ?? []).map(({ field: ref, fn }, index) => {
    const field = findField(table.fields, ref)
    if (!['number', 'money'].includes(kindOf(field))) {
      throw new AppError('bad_request', `Cột ${field.name} không phải số nên không tính được`)
    }
    return sql`, ${sql.raw(fn)}(${heavy.within(() => columnOf(field, 't.'))}) as ${sql.raw(`m${index}`)}`
  })
  const values = (row: Raw | undefined) =>
    measures.map((_, index) => {
      const value = row?.[`m${index}`]
      return value === null || value === undefined ? null : Number(value)
    })
  // Người chỉ thấy một phần dòng thì cùng một câu lệnh ra số khác nhau, không dùng chung được.
  const viewer = table.partial ? principal.userId : null
  const figures = sql`count(*) as count${sql.join(measures, sql``)}`
  const [all] = await cached(
    tx,
    sql`select null as key, ${figures} from ${heavy.from()} where ${heavy.where}`,
    viewer,
  )
  const total: SummaryRow = {
    key: null,
    label: '',
    count: Number(all?.count ?? 0),
    values: values(all),
  }
  if (!input.groupBy) return { total, groups: [] }

  const field = findField(table.fields, input.groupBy)
  if (!GROUPABLE.includes(kindOf(field))) {
    throw new AppError('bad_request', `Không gom được theo cột ${field.name}`)
  }
  if (input.order === 'value' && measures.length === 0) {
    throw new AppError('bad_request', 'Xếp theo value cần ít nhất một measures')
  }
  // Dòng nối tới nhiều dòng khác thì được tính vào từng nhóm.
  const links =
    field.type === 'link'
      ? sql`left join data_links g on g.field_id = ${field.id} and g.from_id = t.id`
      : sql``
  const by = heavy.within(() => groupKey(field, input.unit ?? 'day'))
  const rows = await cached(
    tx,
    sql`select (${by})::text as key, ${figures}
      from ${heavy.from()} ${links} where ${heavy.where} group by 1
      order by ${sql.raw(ORDER[input.order ?? 'count'])}, key limit ${input.top ?? MAX_GROUPS}`,
    viewer,
  )
  const titles = await linkTitles(tx, principal, field, rows, context.directory)
  const labelOf = (key: string | null) => {
    if (kindOf(field) === 'check') return key === 'true' ? 'Có' : 'Không'
    if (field.type === 'link') return key ? (titles?.get(key) ?? '…') : ''
    return displayValue(field, key, context.directory)
  }
  return {
    total,
    groups: rows.map((row) => ({
      key: row.key ?? null,
      label: labelOf(row.key ?? null),
      count: Number(row.count),
      values: values(row),
    })),
  }
}
