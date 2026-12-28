import { createHash } from 'node:crypto'
import type { Condition, FieldType, View } from '@simple/contracts'
import { type Db, dataTables, dataViews } from '@simple/db'
import { eq, isNull, type SQL, sql } from 'drizzle-orm'
import { PgDialect } from 'drizzle-orm/pg-core'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import {
  isStored,
  isTextual,
  pointOf,
  type StoredField,
  sortKey,
  storeName,
  storeOf,
} from './columns'
import { countRows } from './store'
import { findFields, toView } from './tables.repo'

/** Bảng nhỏ thì đọc thẳng còn nhanh hơn. */
const MIN_ROWS = 20_000
/** Mỗi chỉ mục làm việc ghi chậm đi một chút. */
const MAX_INDEXES = 12

const EQUAL_TYPES: readonly FieldType[] = ['select', 'person', 'check']
const RANGE_TYPES: readonly FieldType[] = ['number', 'money', 'date']

const asText = (part: SQL) => new PgDialect().sqlToQuery(sql.join([part], sql``)).sql

/** Điều kiện chỉ nhận đúng một giá trị thì đứng đầu chỉ mục được, phần sau vẫn theo thứ tự sắp xếp. */
function equalField(fields: readonly StoredField[], conditions: readonly Condition[]) {
  for (const { field: ref, op, value } of conditions) {
    const field = fields.find(({ id }) => id === ref)
    if (!field || !EQUAL_TYPES.includes(field.type)) continue
    if (op === 'is' || (op === 'isAny' && Array.isArray(value) && value.length === 1)) return field
  }
  return undefined
}

/** Các chỉ mục giúp mở nhanh mọi cách xem của một bảng, viết sẵn thành phần cột của `create index`. */
export function wantedIndexes(
  fields: readonly StoredField[],
  views: readonly Pick<View, 'config'>[],
  isLinked = false,
): string[] {
  const wanted = new Set<string>()
  const add = (parts: SQL[]) => wanted.add(asText(sql.join([...parts, sql`seq`], sql`, `)))
  // Tra dòng theo tên khi ghi liên kết bằng chữ.
  if (isLinked && fields[0] && isTextual(fields[0])) add([sql`(${sortKey(fields[0])})`])
  for (const { config } of views) {
    const group = fields.find(({ id }) => id === config.by)
    if (group?.type === 'location') wanted.add(`using gist (${asText(pointOf(group))})`)
    else if (group) add([sql`(${sortKey(group)})`])
    // Lưới có nhóm thì mỗi lần cuộn chỉ đọc trong một nhóm.
    const levels = (config.groups ?? []).map((item) => fields.find(({ id }) => id === item.field))
    const stored = levels.filter((field) => field !== undefined && isStored(field.type))
    if (stored.length > 0 && stored.length === levels.length) {
      add(stored.map((field) => sql`(${sortKey(field as StoredField)})`))
    }
    const { match, conditions } = config.filter
    const equal = match === 'all' ? equalField(fields, conditions) : undefined
    const [first] = config.sorts
    const by = first && fields.find(({ id }) => id === first.field)
    // Lựa chọn và người xếp theo tên chứ không theo mã, nên chỉ mục không giúp được.
    const sortable = by && !EQUAL_TYPES.includes(by.type) && isStored(by.type) ? by : undefined
    const order = sortable
      ? [sql`(${sortKey(sortable)}) ${sql.raw(first?.desc ? 'desc' : 'asc')} nulls last`]
      : []
    if (equal) add([sql`(${sortKey(equal)})`, ...order])
    else if (sortable) add(order)
    for (const { field: ref } of conditions) {
      const field = fields.find(({ id }) => id === ref)
      if (field && RANGE_TYPES.includes(field.type)) add([sql`(${sortKey(field)}) asc nulls last`])
    }
  }
  return [...wanted].slice(0, MAX_INDEXES)
}

const nameFor = (tableId: string, definition: string) => {
  const hash = createHash('sha256').update(`${tableId}:${definition}`).digest('hex')
  return `auto_${hash.slice(0, 24)}`
}

async function tuneTable(db: Db, tableId: string, log: Logger) {
  const fields = await db.transaction((tx) => findFields(tx, [tableId]))
  const views = await db.select().from(dataViews).where(eq(dataViews.tableId, tableId))
  const { rows: linked } = await db.execute(sql`
    select 1 from data_fields where options->>'linkTableId' = ${tableId} and deleted_at is null
    limit 1`)
  const wanted = new Map(
    wantedIndexes(fields, views.map(toView), linked.length > 0).map((definition) => [
      nameFor(tableId, definition),
      definition,
    ]),
  )
  const { rows: existing } = await db.execute<{ name: string; valid: boolean }>(sql`
    select i.relname as name, x.indisvalid as valid
    from pg_index x join pg_class i on i.oid = x.indexrelid join pg_class t on t.oid = x.indrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'data' and t.relname = ${storeName(tableId)} and i.relname like 'auto\\_%'`)
  const have = new Set(existing.filter(({ valid }) => valid).map(({ name }) => name))
  // Dựng dở vì tắt máy giữa chừng thì chỉ mục nằm lại nhưng không dùng được, phải bỏ đi.
  const unwanted = existing.filter(({ name, valid }) => !valid || !wanted.has(name))
  const missing = [...wanted].filter(([name]) => !have.has(name))
  if (unwanted.length === 0 && missing.length === 0) return
  // Lệnh `concurrently` không khóa việc ghi, nhưng phải chạy ngoài giao dịch và có thể rất lâu.
  const client = await (db as Db & { $client: import('pg').Pool }).$client.connect()
  try {
    await client.query('set statement_timeout = 0')
    for (const { name } of unwanted) {
      await client.query(`drop index concurrently if exists "data"."${name}"`)
    }
    for (const [name, definition] of missing) {
      const started = Date.now()
      await client.query(
        `create index concurrently if not exists "${name}" on ${asText(storeOf(tableId))} ${definition.startsWith('using ') ? definition : `(${definition})`} where deleted_at is null`,
      )
      log.info({ tableId, ms: Date.now() - started }, 'đã tạo chỉ mục cho bảng dữ liệu')
    }
    await client.query(`analyze ${asText(storeOf(tableId))}`)
  } finally {
    await client.query('reset statement_timeout').catch(() => {})
    client.release()
  }
}

/** Xem lại chỉ mục của các bảng lớn theo những cách xem đang có. */
export function createTuner({ db }: Pick<Services, 'db'>, log: Logger, minRows = MIN_ROWS) {
  return async () => {
    const tables = await db
      .select({ id: dataTables.id })
      .from(dataTables)
      .where(isNull(dataTables.deletedAt))
    const counts = await db.transaction((tx) =>
      countRows(
        tx,
        tables.map(({ id }) => id),
      ),
    )
    for (const { id } of tables) {
      if ((counts.get(id) ?? 0) < minRows) continue
      await tuneTable(db, id, log).catch((error) =>
        log.error({ err: error, tableId: id }, 'Tạo chỉ mục lỗi, sẽ thử lại'),
      )
    }
  }
}
