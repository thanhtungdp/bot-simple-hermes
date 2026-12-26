import type { CellInput, RecordFields } from '@simple/contracts'
import { sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import {
  ARRAY_TYPES,
  columnOf,
  findField,
  isTextual,
  type LoadedTable,
  readValue,
  type StoredField,
  type StoredValue,
  sortKey,
  storeOf,
} from '../tables'
import { createRecords, type RecordEdit, type Target, updateRecords } from './write'

export const KEY_TYPES = ['text', 'phone', 'number', 'date', 'auto']

/** Cột dùng để biết dòng nào đã có. */
export function keyOf(table: LoadedTable, ref: string): StoredField {
  const key = findField(table.fields, ref)
  if (key.locked) {
    throw new AppError('forbidden', `Bạn chỉ được xem cột ${key.name} nên không dùng làm khóa được`)
  }
  if (KEY_TYPES.includes(key.type)) return key
  throw new AppError('bad_request', 'Cột khóa phải là chữ, số, ngày, điện thoại hoặc số tự tăng')
}

/**
 * Các dòng đang có cho từng giá trị khóa. Hai lần đồng bộ cùng lúc phải lần lượt, nếu không cả hai
 * cùng thấy "chưa có" và thêm trùng.
 */
export async function rowsWithKey(
  ctx: OperationContext,
  table: LoadedTable,
  key: StoredField,
  values: readonly StoredValue[],
): Promise<Map<string, string[]>> {
  await ctx.tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`${table.id}:upsert`}, 727))`,
  )
  const type = key.auto ? 'bigint[]' : ARRAY_TYPES[key.type as keyof typeof ARRAY_TYPES]
  const column = key.auto ? sortKey(key) : columnOf(key)
  const match = isTextual(key)
    ? sql`${sortKey(key)} = any(${sql.param(values.map((v) => String(v).slice(0, 200)))}::text[]) and `
    : sql``
  const { rows } = await ctx.tx.execute<{ id: string; key: string }>(sql`
    select id, ${column} as key from ${storeOf(table.id)}
    where ${match}${column} = any(${sql.param([...values])}::${sql.raw(type)})
      and deleted_at is null order by seq`)
  const found = new Map<string, string[]>()
  for (const row of rows) {
    const text = String(key.type === 'number' ? Number(row.key) : row.key)
    found.set(text, [...(found.get(text) ?? []), row.id])
  }
  return found
}

/** Sửa dòng có cùng khóa, chưa có thì thêm. */
export async function upsertRecords(
  ctx: OperationContext,
  target: Target,
  keyRef: string,
  records: readonly RecordFields[],
) {
  const { table, directory } = target
  const key = keyOf(table, keyRef)
  const keyed = records.map((fields, index) => {
    const ref = Object.keys(fields).find((name) => findField(table.fields, name).id === key.id)
    const reading = readValue(key, (ref ? fields[ref] : null) as CellInput, directory)
    if ('problem' in reading || reading.value === null) {
      const message = 'problem' in reading ? reading.problem : 'Thiếu giá trị khóa'
      const issues = [{ path: `${index}.${key.name}`, message }]
      throw new AppError('bad_request', 'Có dòng thiếu khóa', issues)
    }
    // Số tự tăng chỉ để tìm dòng, không ghi lại được.
    const { [ref ?? '']: _, ...others } = fields
    return { fields: key.auto ? others : fields, key: String(reading.value), value: reading.value }
  })
  if (new Set(keyed.map((item) => item.key)).size !== keyed.length) {
    throw new AppError('bad_request', `Có hai dòng cùng ${key.name} trong một lần gửi`)
  }
  const existing = new Map<string, string>()
  for (const [text, ids] of await rowsWithKey(
    ctx,
    table,
    key,
    keyed.map(({ value }) => value),
  )) {
    if (ids.length > 1) {
      throw new AppError('conflict', `Bảng đang có nhiều dòng cùng ${key.name} "${text}"`)
    }
    existing.set(text, ids[0] ?? '')
  }
  const edits: RecordEdit[] = []
  const fresh: RecordFields[] = []
  for (const { fields, key: text } of keyed) {
    const id = existing.get(text)
    if (id) edits.push({ id, fields })
    else fresh.push(fields)
  }
  if (edits.length > 0) await updateRecords(ctx, target, edits)
  const created = fresh.length > 0 ? await createRecords(ctx, target, fresh) : []
  // Trả về đúng thứ tự đã gửi.
  let next = 0
  const ids = keyed.map(({ key: text }) => existing.get(text) ?? created[next++] ?? '')
  return { ids, created: created.length, updated: edits.length }
}
