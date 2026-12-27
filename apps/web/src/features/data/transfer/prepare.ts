import {
  dataApi,
  type ImportColumn,
  type ImportRow,
  importRows,
  missingChoices,
  newFields,
} from '@simple/chat-core'
import type { Currency, Field, Table } from '@simple/contracts'
import type { ImportSheet } from './import.worker'

export interface ImportPlan {
  sheet: ImportSheet
  header: number
  columns: readonly ImportColumn[]
  /** Cột dùng để nhận ra dòng đã có. */
  keyId?: string
  /** Đơn vị cho cột tiền mới khi trong file không có ký hiệu nào. */
  currency: Currency
}
export interface ImportReady {
  tableId: string
  keyField?: string
  rows: ImportRow[]
}

/** Tạo bảng hoặc các cột còn thiếu, thêm lựa chọn mới, rồi xếp dữ liệu vào từng cột. */
export async function prepareImport(
  { sheet, header, columns, keyId, currency }: ImportPlan,
  into: { table: Table; canCreate: boolean } | { baseId: string; name: string; viewName: string },
): Promise<ImportReady> {
  const body = sheet.rows.slice(header + 1)
  const usual = 'table' in into && into.table.fields.find(({ type }) => type === 'money')?.currency
  const fresh = newFields(body, columns, usual || currency)
  const fields = new Map<number, Pick<Field, 'id' | 'type'>>()
  if ('baseId' in into) {
    const { baseId, name, viewName } = into
    const table = await dataApi.createTable(baseId, { name, viewName, fields: [...fresh.values()] })
    ;[...fresh.keys()].forEach((index, at) => {
      const field = table.fields[at]
      if (field) fields.set(index, field)
    })
    return { tableId: table.id, rows: importRows(sheet.rows, header, fields) }
  }
  const { table, canCreate } = into
  for (const [index, { target }] of columns.entries()) {
    const wanted = fresh.get(index)
    if (wanted) fields.set(index, await dataApi.createField(table.id, wanted))
    if (!target || !('field' in target)) continue
    const field = table.fields.find(({ id }) => id === target.field)
    if (!field) continue
    fields.set(index, field)
    if (field.type !== 'select' || !canCreate) continue
    const missing = missingChoices(body, index, field.choices)
    if (missing.length > 0) {
      await dataApi.updateField(field.id, { choices: [...field.choices, ...missing] })
    }
  }
  return {
    tableId: table.id,
    keyField: keyId,
    rows: importRows(sheet.rows, header, fields, keyId),
  }
}
