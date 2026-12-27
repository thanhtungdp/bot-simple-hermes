import { decimalsOf } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { type SQL, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import { columnType, newColumnName, type StoredField, storeName, storeOf } from './columns'

/** Chờ khóa quá lâu thì thôi, để một lần sửa cột không làm mọi người đứng đợi. */
const LOCK_TIMEOUT = '4s'
const LOCK_NOT_AVAILABLE = '55P03'

const codeOf = (error: unknown): unknown => {
  const { code, cause } = (error ?? {}) as { code?: unknown; cause?: unknown }
  return code ?? (cause ? codeOf(cause) : undefined)
}

export async function alterStore(tx: Tx, statement: SQL) {
  await tx.execute(sql.raw(`set local lock_timeout = '${LOCK_TIMEOUT}'`))
  try {
    await tx.execute(statement)
  } catch (error) {
    if (codeOf(error) !== LOCK_NOT_AVAILABLE) throw error
    throw new AppError('conflict', 'Bảng đang được dùng nhiều, thử lại sau ít giây')
  }
}

/** Mỗi bảng của người dùng là một bảng thật, có sẵn chỉ mục cho thứ tự tạo và ô tìm. */
export async function createStore(tx: Tx, tableId: string) {
  const name = storeName(tableId)
  const table = storeOf(tableId)
  await tx.execute(sql`create table ${table} (
    id uuid primary key,
    seq bigint generated always as identity,
    search text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    deleted_at timestamptz
  )`)
  const index = (suffix: string) => sql.identifier(`${name}_${suffix}`)
  await tx.execute(sql`create unique index ${index('seq')} on ${table} (seq)`)
  await tx.execute(sql`create index ${index('live')} on ${table} (seq) where deleted_at is null`)
  await tx.execute(
    sql`create index ${index('gone')} on ${table} (deleted_at) where deleted_at is not null`,
  )
  await tx.execute(
    sql`create index ${index('find')} on ${table} using gin (search public.gin_trgm_ops)`,
  )
}

/** Thêm cột vào bảng triệu dòng cũng xong ngay, vì PostgreSQL không phải viết lại các dòng cũ. */
export async function addColumn(tx: Tx, tableId: string, type: StoredField['type']) {
  const kind = columnType(type)
  if (!kind) return null
  const column = newColumnName()
  await alterStore(
    tx,
    sql`alter table ${storeOf(tableId)} add column ${sql.identifier(column)} ${kind}`,
  )
  return column
}

/** Cột tiền có từ trước chỉ giữ hai số lẻ. Chuyển sang đơn vị viết ba số lẻ thì phải nới ra. */
export async function fitCurrency(
  tx: Tx,
  { tableId, column }: Pick<StoredField, 'tableId' | 'column'>,
  currency: string,
) {
  if (!column || decimalsOf(currency) <= 2) return
  const { rows } = await tx.execute<{ scale: number }>(sql`
    select numeric_scale as scale from information_schema.columns
    where table_schema = 'data' and table_name = ${storeName(tableId)} and column_name = ${column}`)
  if ((rows[0]?.scale ?? 4) >= 4) return
  await alterStore(
    tx,
    sql`alter table ${storeOf(tableId)} alter column ${sql.identifier(column)} type numeric(20,4)`,
  )
}

export const dropColumn = (tx: Tx, tableId: string, column: string) =>
  alterStore(
    tx,
    sql`alter table ${storeOf(tableId)} drop column if exists ${sql.identifier(column)}`,
  )

export const dropStore = (tx: Tx, tableId: string) =>
  alterStore(tx, sql`drop table if exists ${storeOf(tableId)}`)

/** Từ mức này trở lên thì dùng số ước lượng của PostgreSQL thay cho đếm từng dòng. */
const COUNT_EXACT_UNDER = 50_000

/** Số dòng của từng bảng. Bảng chỉ thấy một phần thì đếm thật, vì ước lượng là của cả bảng. */
export async function countRows(
  tx: Tx,
  tableIds: readonly string[],
  partial: ReadonlySet<string> = new Set(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  if (tableIds.length === 0) return counts
  const idOf = new Map(tableIds.map((id) => [storeName(id), id]))
  const { rows } = await tx.execute<{ name: string; estimate: number }>(sql`
    select c.relname as name, c.reltuples::float8 as estimate
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'data' and c.relname = any(${sql.param([...idOf.keys()])}::text[])`)
  const small: string[] = []
  for (const { name, estimate } of rows) {
    const id = idOf.get(name)
    if (!id) continue
    if (estimate >= COUNT_EXACT_UNDER && !partial.has(id)) counts.set(id, Math.round(estimate))
    else small.push(id)
  }
  if (small.length === 0) return counts
  const parts = small.map(
    (id) =>
      sql`select ${id}::text as id, count(*)::int as n from ${storeOf(id)} where deleted_at is null`,
  )
  const exact = await tx.execute<{ id: string; n: number }>(sql.join(parts, sql` union all `))
  for (const { id, n } of exact.rows) counts.set(id, n)
  return counts
}

/** Bao nhiêu dòng, theo ước lượng. Đủ để quyết định việc nặng có làm ngay được không. */
export const roughCount = async (tx: Tx, tableId: string) =>
  (await countRows(tx, [tableId])).get(tableId) ?? 0
