import { type CellValue, foldText, formatMoney, kindOf, type TableRecord } from '@simple/contracts'
import type { StoredField } from '../tables'

const MAX_CELL = 500
const MAX_LINES = 10
/** Thay cho giá trị của cột gắn nhãn Mật. */
const WITHHELD = '•••'

const twoDigits = (text: string) => text.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1')

/** Giá trị của ô viết cho người đọc. Dấu @ trong ô không được gọi ai. */
function cellText(field: StoredField, value: CellValue | undefined): string {
  if (value === undefined || value === null) return '…'
  if (typeof value === 'boolean') return value ? '✓' : '✗'
  if (typeof value === 'number') {
    return kindOf(field) === 'money'
      ? formatMoney(value, field.currency)
      : value.toLocaleString('vi-VN')
  }
  const text = Array.isArray(value)
    ? value.map((item) => ('title' in item ? item.title : item.name) ?? '…').join(', ')
    : kindOf(field) === 'date'
      ? twoDigits(value)
      : value
  return text.replace(/(^|\s)@/g, '$1').slice(0, MAX_CELL)
}

/** Thay `{Tên cột}` bằng giá trị. Tên không khớp cột nào thì giữ nguyên để người viết thấy mà sửa. */
export const fillTemplate = (
  template: string,
  fields: readonly StoredField[],
  record: TableRecord,
  withheld: ReadonlySet<string> = new Set(),
) =>
  template.replace(/(@?)\{([^{}]+)\}/g, (whole, at: string, name: string) => {
    const wanted = foldText(name.trim())
    const field =
      fields.find((item) => item.name === name.trim()) ??
      fields.find((item) => foldText(item.name) === wanted)
    if (!field) return whole
    if (withheld.has(field.id)) return WITHHELD
    const value = record.fields[field.name]
    // Chưa có người phụ trách thì bỏ luôn dấu @.
    return at && value === undefined ? '' : at + cellText(field, value)
  })

/** Nhiều dòng cùng lúc thì gộp vào một tin, để kênh không bị ngập. */
export function digest(lines: readonly string[], count: number): string {
  const shown = [...new Set(lines.slice(0, MAX_LINES))]
  const rest = count - Math.min(lines.length, MAX_LINES)
  return [...shown, ...(rest > 0 ? [`… và ${rest.toLocaleString('vi-VN')} dòng nữa`] : [])].join(
    '\n',
  )
}
