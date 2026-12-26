import type { CellValue, RecordExport } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { sql } from 'drizzle-orm'
import type { Principal } from '../../../kernel/principal'
import { findField, type StoredField, storeOf } from '../../tables'
import { orderOf } from '../filters'
import { columnsOf, resolveScope, type StoredRow, toRecords } from '../records.repo'
import type { Cell } from './xlsx'

const BATCH = 1_000

const cellOf = (value: CellValue | undefined): Cell => {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) return value
  return value.map((item) => ('title' in item ? (item.title ?? '…') : item.name)).join(', ')
}

export async function planExport(tx: Tx, principal: Principal, input: RecordExport) {
  const scope = await resolveScope(tx, principal, input)
  const fields = input.fields?.map((ref) => findField(scope.table.fields, ref))
  // Câu sắp xếp sai thì phải báo ngay ở đây, trước khi file bắt đầu được gửi đi.
  return {
    ...scope,
    order: orderOf(scope.context, scope.sorts),
    fields: fields ?? scope.table.fields,
  }
}
export type ExportPlan = Awaited<ReturnType<typeof planExport>>

/** Đọc lần lượt bằng con trỏ của PostgreSQL. Người khác sửa bảng giữa chừng cũng không làm lệch file. */
export async function* readAll(
  tx: Tx,
  principal: Principal,
  { table, context, where, order, fields }: ExportPlan,
): AsyncGenerator<Cell[][]> {
  await tx.execute(sql`declare export_rows no scroll cursor for
    select ${columnsOf(fields, 't.')} from ${storeOf(table.id)} t where ${where} order by ${order}`)
  for (;;) {
    const { rows } = await tx.execute<StoredRow>(
      sql`fetch forward ${sql.raw(String(BATCH))} from export_rows`,
    )
    if (rows.length === 0) return
    const records = await toRecords(tx, principal, rows, {
      fields,
      directory: context.directory,
      format: 'names',
    })
    yield records.map((record) =>
      fields.map((field: StoredField) => cellOf(record.fields[field.name])),
    )
  }
}
