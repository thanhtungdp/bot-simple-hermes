import type { CellInput, RecordFields, RecordImported } from '@simple/contracts'
import type { Issue } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { findField, readValue, type StoredField, type StoredValue } from '../tables'
import { keyOf, rowsWithKey } from './upsert'
import { createRecords, type Target, updateRecords } from './write'

const MAX_ISSUES = 100

interface Row {
  /** Dòng thứ mấy trong lần gửi. */
  row: number
  fields: RecordFields
  key?: StoredValue
}

/** Đọc khóa của từng dòng. Hai dòng cùng khóa thì gộp lại, ô ở dòng sau thắng. */
function readKeys(
  { table, directory }: Target,
  key: StoredField,
  records: readonly RecordFields[],
) {
  const rows: Row[] = []
  const byKey = new Map<string, Row>()
  records.forEach((record, row) => {
    const ref = Object.keys(record).find((name) => findField(table.fields, name).id === key.id)
    const reading = readValue(key, (ref ? record[ref] : null) as CellInput, directory)
    const value = 'problem' in reading ? null : reading.value
    // Số tự tăng chỉ để tìm dòng, không ghi lại được.
    const { [ref ?? '']: _, ...others } = record
    const fields = key.auto ? others : record
    const same = value === null ? undefined : byKey.get(String(value))
    if (same) {
      same.fields = { ...same.fields, ...fields }
      return
    }
    const item: Row = { row, fields, key: value }
    rows.push(item)
    if (value !== null) byKey.set(String(value), item)
  })
  return rows
}

/** Ghi một phần của file. Ô không đọc được thì bỏ qua và báo lại, các ô khác vẫn vào. */
export async function importRecords(
  ctx: OperationContext,
  given: Target,
  { keyField, records }: { keyField?: string; records: readonly RecordFields[] },
): Promise<RecordImported> {
  const target = { ...given, imported: true }
  const key = keyField ? keyOf(target.table, keyField) : undefined
  const rows: Row[] = key
    ? readKeys(target, key, records)
    : records.map((fields, row) => ({ row, fields }))
  const values = rows.flatMap(({ key: value }) => value ?? [])
  const existing =
    key && values.length > 0 ? await rowsWithKey(ctx, target.table, key, values) : new Map()

  const issues: RecordImported['issues'] = []
  const fresh: Row[] = []
  const edits: (Row & { id: string })[] = []
  for (const item of rows) {
    const ids: string[] = existing.get(String(item.key)) ?? []
    if (ids.length > 1) {
      const message = `Bảng đang có ${ids.length} dòng cùng giá trị "${item.key}", chưa biết sửa dòng nào`
      issues.push({ row: item.row, field: key?.name ?? '', message })
    } else if (ids[0]) edits.push({ ...item, id: ids[0] })
    else fresh.push(item)
  }
  const collect = async (part: readonly Row[], write: (skipped: Issue[]) => Promise<unknown>) => {
    if (part.length === 0) return
    const skipped: Issue[] = []
    await write(skipped)
    for (const { path, message } of skipped) {
      const dot = path.indexOf('.')
      const { row } = part[Number(path.slice(0, dot))] ?? { row: 0 }
      issues.push({ row, field: path.slice(dot + 1), message })
    }
  }
  await collect(edits, (skipped) => updateRecords(ctx, target, edits, skipped))
  await collect(fresh, (skipped) =>
    createRecords(
      ctx,
      target,
      fresh.map(({ fields }) => fields),
      skipped,
    ),
  )
  issues.sort((a, b) => a.row - b.row)
  return {
    created: fresh.length,
    updated: edits.length,
    skipped: issues.length,
    issues: issues.slice(0, MAX_ISSUES),
  }
}
