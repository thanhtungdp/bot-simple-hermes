import type { RowRule } from '@simple/contracts'
import { dataFields, dataRowRules, type Tx } from '@simple/db'
import { and, eq, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { Principal } from '../../kernel/principal'
import { type StoredField, storeName, storeOf } from './columns'
import { alterStore } from './store'
import { lockTable } from './tables.repo'

const POLICY = sql.identifier('simple_rows')

/**
 * Viết lại điều kiện xem dòng của một bảng. Quy tắc nằm trong `data_row_rules` và được đọc một lần
 * cho mỗi câu truy vấn, ở đây chỉ cần biết những cột nào có mặt trong quy tắc.
 */
async function writePolicy(tx: Tx, tableId: string) {
  const store = storeOf(tableId)
  const fields = await tx
    .selectDistinct({ id: dataFields.id, column: dataFields.column })
    .from(dataRowRules)
    .innerJoin(dataFields, eq(dataFields.id, dataRowRules.fieldId))
    .where(eq(dataRowRules.tableId, tableId))
  await alterStore(tx, sql`drop policy if exists ${POLICY} on ${store}`)
  if (fields.length === 0) {
    await alterStore(tx, sql`alter table ${store} disable row level security`)
    return
  }
  // Lệnh tạo quy tắc không nhận tham số, mã ở đây do máy sinh nên ghép thẳng được.
  const idOf = (id: string) => sql.raw(`'${id}'::uuid`)
  const parts = fields.map(
    ({ id, column }) => sql`${sql.identifier(column ?? '')} = any (array(
      select public.simple_allowed(${idOf(tableId)}, ${idOf(id)})))`,
  )
  await alterStore(
    tx,
    sql`create policy ${POLICY} on ${store} using (
      (select public.simple_opens(${idOf(tableId)})) or ${sql.join(parts, sql` or `)})`,
  )
  await alterStore(tx, sql`alter table ${store} enable row level security`)
}

function assertRule({ value }: RowRule, field: StoredField) {
  if (field.type === 'person' && value === null) return
  if (field.type === 'select' && field.choices.some(({ id }) => id === value)) return
  throw new AppError(
    'bad_request',
    `Quy tắc theo cột ${field.name} cần là chính người xem ở cột người, hoặc một lựa chọn đang có`,
  )
}

/** Thay mọi quy tắc của một nhóm trong các bảng này. */
export async function saveRules(
  tx: Tx,
  groupId: string,
  fieldsOf: ReadonlyMap<string, readonly StoredField[]>,
  rules: readonly RowRule[],
) {
  const wanted = new Map(rules.map((rule) => [rule.tableId, rule]))
  if (wanted.size !== rules.length) {
    throw new AppError('bad_request', 'Mỗi bảng chỉ có một quy tắc cho mỗi nhóm')
  }
  for (const [tableId, rule] of wanted) {
    const fields = fieldsOf.get(tableId)
    if (!fields) throw new AppError('bad_request', 'Có bảng không nằm trong bộ dữ liệu này')
    const field = fields.find(({ id }) => id === rule.fieldId)
    if (!field) throw new AppError('bad_request', 'Có cột không nằm trong bảng của quy tắc')
    assertRule(rule, field)
  }
  // Khóa theo một thứ tự để hai người cùng lưu không chờ nhau vòng tròn.
  for (const tableId of [...fieldsOf.keys()].sort()) {
    const mine = and(eq(dataRowRules.tableId, tableId), eq(dataRowRules.groupId, groupId))
    const [before] = await tx.select().from(dataRowRules).where(mine)
    const rule = wanted.get(tableId)
    if (before?.fieldId === rule?.fieldId && (before?.value ?? null) === (rule?.value ?? null)) {
      continue
    }
    await lockTable(tx, tableId, 'alter')
    await tx.delete(dataRowRules).where(mine)
    if (rule) await tx.insert(dataRowRules).values({ ...rule, groupId })
    await writePolicy(tx, tableId)
  }
}

/** Đổi loại hay xóa cột đang giữ quy tắc thì không còn gì để lọc, nên phải bỏ quy tắc trước. */
export async function assertNotRuling(tx: Tx, { id, name, tableId }: StoredField) {
  const [rule] = await tx
    .select({ fieldId: dataRowRules.fieldId })
    .from(dataRowRules)
    .where(eq(dataRowRules.fieldId, id))
    .limit(1)
  if (!rule) {
    // Xóa một nhóm quyền là quy tắc của nó mất theo, còn điều kiện ở bảng vẫn giữ cột này.
    const { rows } = await tx.execute(sql`
      select 1 from pg_policies where schemaname = 'data' and tablename = ${storeName(tableId)}`)
    if (rows.length > 0) await writePolicy(tx, tableId)
    return
  }
  throw new AppError(
    'conflict',
    `Cột ${name} đang quyết định ai thấy dòng nào. Bỏ quy tắc trong phần chia sẻ bộ dữ liệu trước`,
  )
}

/** Từ đây trong giao dịch, bảng này chỉ còn những dòng người gọi được sửa. */
export const startWriting = (tx: Tx, tableId: string) =>
  tx.execute(sql`select set_config('simple.writing', ${tableId}, true)`)

const stopWriting = (tx: Tx) => tx.execute(sql`select set_config('simple.writing', '', true)`)

/** Có dòng xem được mà không sửa được thì nói đúng như vậy, thay cho "không tìm thấy". */
export async function assertReadOnly(tx: Tx, tableId: string, ids: readonly string[]) {
  await stopWriting(tx)
  const { rows } = await tx.execute<{ id: string }>(sql`
    select id from ${storeOf(tableId)}
    where id = any(${sql.param([...ids])}::uuid[]) and deleted_at is null limit 1`)
  if (rows.length > 0) throw new AppError('forbidden', 'Bạn chỉ được xem dòng này')
}

export interface OwnValue {
  fieldId: string
  value: string
}

/** Người chỉ thấy một phần dòng thêm dòng mới thì dòng phải mang một trong các giá trị này. */
export async function ownValues(tx: Tx, principal: Principal, tableId: string) {
  if (!principal.userId) return []
  const { rows } = await tx.execute<{ field_id: string; value: string }>(sql`
    select r.field_id, a.value
    from (select distinct field_id from data_row_rules where table_id = ${tableId}) r
    cross join lateral public.simple_allowed(${tableId}::uuid, r.field_id) as a(value)
    where not public.simple_opens(${tableId}::uuid)`)
  return rows.map(({ field_id, value }): OwnValue => ({ fieldId: field_id, value }))
}

const NOT_ALLOWED = '42501'

/** Dòng ghi xuống mà chính người ghi không được xem thì PostgreSQL từ chối. Nói lại cho dễ hiểu. */
export async function keepInside<T>(work: PromiseLike<T>): Promise<T> {
  try {
    return await work
  } catch (error) {
    const { code, cause } = error as { code?: string; cause?: { code?: string } }
    if ((cause?.code ?? code) !== NOT_ALLOWED) throw error
    throw new AppError('forbidden', 'Dòng này sẽ ra ngoài phần bạn được xem nên không lưu được')
  }
}
