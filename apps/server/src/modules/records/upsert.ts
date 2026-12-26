import type { CellInput, RecordFields } from '@simple/contracts'
import { sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import {
  ARRAY_TYPES,
  columnOf,
  findField,
  isTextual,
  readValue,
  type StoredValue,
  sortKey,
  storeOf,
} from '../tables'
import { createRecords, type RecordEdit, type Target, updateRecords } from './write'

const KEY_TYPES = ['text', 'phone', 'number', 'date']

/** Hai lần đồng bộ cùng lúc phải lần lượt, nếu không cả hai cùng thấy "chưa có" và thêm trùng. */
export async function upsertRecords(
  ctx: OperationContext,
  target: Target,
  keyRef: string,
  records: readonly RecordFields[],
) {
  const { table, directory } = target
  const key = findField(table.fields, keyRef)
  if (!KEY_TYPES.includes(key.type)) {
    throw new AppError('bad_request', 'Cột khóa phải là chữ, số, ngày hoặc điện thoại')
  }
  const type = key.type as keyof typeof ARRAY_TYPES
  const keyed = records.map((fields, index) => {
    const ref = Object.keys(fields).find((name) => findField(table.fields, name).id === key.id)
    const reading = readValue(key, (ref ? fields[ref] : null) as CellInput, directory)
    if ('problem' in reading || reading.value === null) {
      const message = 'problem' in reading ? reading.problem : 'Thiếu giá trị khóa'
      const issues = [{ path: `${index}.${key.name}`, message }]
      throw new AppError('bad_request', 'Có dòng thiếu khóa', issues)
    }
    return { fields, key: String(reading.value), value: reading.value }
  })
  if (new Set(keyed.map((item) => item.key)).size !== keyed.length) {
    throw new AppError('bad_request', `Có hai dòng cùng ${key.name} trong một lần gửi`)
  }
  await ctx.tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`${table.id}:upsert`}, 727))`,
  )
  const values: StoredValue[] = keyed.map(({ value }) => value)
  const match = isTextual(key)
    ? sql`${sortKey(key)} = any(${sql.param(values.map((v) => String(v).slice(0, 200)))}::text[]) and `
    : sql``
  const { rows } = await ctx.tx.execute<{ id: string; key: string }>(sql`
    select id, ${columnOf(key)} as key from ${storeOf(table.id)}
    where ${match}${columnOf(key)} = any(${sql.param(values)}::${sql.raw(ARRAY_TYPES[type])})
      and deleted_at is null order by seq`)
  const keyText = (value: unknown) => String(key.type === 'number' ? Number(value) : value)
  const existing = new Map<string, string>()
  for (const row of rows) {
    if (existing.has(keyText(row.key))) {
      throw new AppError('conflict', `Bảng đang có nhiều dòng cùng ${key.name} "${row.key}"`)
    }
    existing.set(keyText(row.key), row.id)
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
