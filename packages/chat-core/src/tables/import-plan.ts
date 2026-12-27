import type { Choice, Currency, Field, FieldType, NewChoice, NewField } from '@simple/contracts'
import {
  CHOICE_COLORS,
  foldText,
  formatDate,
  formatNumber,
  guessCurrency,
  isFileType,
  isFixed,
  MAX_CELL_LENGTH,
} from '@simple/contracts/table-values'
import type { RecordWrite } from './api'
import { guessType } from './values'

/** Ô đọc từ file. Ngày đã thành `2026-12-31`, số vẫn là số nên không lẫn dấu chấm với dấu phẩy. */
export type SheetCell = string | number | boolean | null
export type SheetRow = readonly SheetCell[]

/** Một cột của file sẽ đi đâu: vào cột có sẵn, thành cột mới, hay bỏ qua. */
export type Target = { field: string } | { create: FieldType } | null
export interface ImportColumn {
  name: string
  sample: string
  target: Target
}

/** Các loại đọc được từ chữ trong file. */
export const IMPORT_TYPES: readonly FieldType[] = [
  'text',
  'number',
  'money',
  'select',
  'date',
  'check',
  'phone',
  'location',
]
const PRIMARY: readonly FieldType[] = ['text', 'number', 'date', 'phone']
const MAX_CHOICES = 200
const SAMPLE = 500

const isBlank = (cell: SheetCell | undefined) =>
  cell === null || cell === undefined || (typeof cell === 'string' && cell.trim() === '')
const textOf = (cell: SheetCell | undefined) =>
  isBlank(cell) ? '' : typeof cell === 'boolean' ? (cell ? '✓' : '') : String(cell).trim()

/** Dòng tên cột thường là dòng đầu tiên kín ô nhất, vì phía trên hay có tên báo cáo. */
export function guessHeader(rows: readonly SheetRow[]): number {
  const filled = rows.slice(0, 15).map((row) => row.filter((cell) => !isBlank(cell)).length)
  const most = Math.max(0, ...filled)
  return Math.max(
    0,
    filled.findIndex((count) => count > 0 && count >= most * 0.7),
  )
}

/** Chữ lặp đi lặp lại ít kiểu, ví dụ trạng thái, thì hợp làm cột chọn một. */
function looksLikeChoices(values: readonly string[]) {
  const distinct = new Set(values.map(foldText))
  return (
    values.length >= 6 &&
    distinct.size <= 12 &&
    distinct.size * 3 <= values.length &&
    values.every((value) => value.length <= 40)
  )
}

const MONEY = /\b(gia|tien|phi|cong no|doanh (thu|so)|price|amount|cost)\b/

function guessColumn(name: string, cells: readonly (SheetCell | undefined)[]): FieldType {
  const type = guessCells(cells)
  return type === 'number' && MONEY.test(foldText(name)) ? 'money' : type
}

function guessCells(cells: readonly (SheetCell | undefined)[]): FieldType {
  const filled = cells.filter((cell) => !isBlank(cell))
  if (filled.length === 0) return 'text'
  if (filled.every((cell) => typeof cell === 'boolean')) return 'check'
  // Vài ô ghi chú lẫn trong cột số thì vẫn là cột số, các ô đó sẽ được báo sau khi nhập.
  const numbers = filled.filter((cell) => typeof cell === 'number').length
  if (numbers === filled.length || (filled.length >= 20 && numbers >= filled.length * 0.95)) {
    return 'number'
  }
  const texts = filled.map(textOf)
  if (texts.every((text) => /^(x|✓|✔|true|false)$/i.test(text))) return 'check'
  const type = guessType(texts)
  return type === 'text' && looksLikeChoices(texts) ? 'select' : type
}

/** Đề nghị sẵn cho từng cột của file. Cột trùng tên thì vào đúng cột đó, không phân biệt dấu. */
export function planColumns(
  rows: readonly SheetRow[],
  header: number,
  options: { fields?: readonly Field[]; create: boolean; unnamed: string },
): ImportColumn[] {
  const { fields, create, unnamed } = options
  const body = rows.slice(header + 1, header + 1 + SAMPLE)
  const width = Math.max(rows[header]?.length ?? 0, ...body.map((row) => row.length))
  const taken = new Set<string>()
  const names = new Set<string>()
  const columns: ImportColumn[] = []
  for (let index = 0; index < width; index += 1) {
    const cells = body.map((row) => row[index])
    const title = textOf(rows[header]?.[index]).replaceAll(/\s+/g, ' ')
    const first = cells.find((cell) => !isBlank(cell))
    if (!title && first === undefined) {
      columns.push({ name: '', sample: '', target: null })
      continue
    }
    const base = title.slice(0, 70) || `${unnamed} ${index + 1}`
    let name = base
    for (let n = 2; names.has(foldText(name)); n += 1) name = `${base} ${n}`
    names.add(foldText(name))
    const field = fields?.find(
      (item) => !taken.has(item.id) && foldText(item.name) === foldText(name),
    )
    if (field) taken.add(field.id)
    const usable = field && !isFileType(field.type)
    const target: Target = usable
      ? { field: field.id }
      : create && !field
        ? { create: guessColumn(name, cells) }
        : null
    const sample =
      typeof first === 'number'
        ? formatNumber(first)
        : typeof first === 'string' && /^\d{4}-\d\d-\d\d$/.test(first)
          ? formatDate(first)
          : textOf(first)
    columns.push({ name, sample: sample.slice(0, 80), target })
  }
  return fields ? columns : withPrimary(columns)
}

/** Bảng mới: cột đầu tiên được nhập là tên của dòng, nên phải là loại dùng làm tên được. */
export function withPrimary(columns: readonly ImportColumn[]): ImportColumn[] {
  const first = columns.findIndex(({ target }) => target)
  return columns.map((column, index) => {
    if (index !== first || !column.target || !('create' in column.target)) return column
    const { create } = column.target
    if (PRIMARY.includes(create)) return column
    return { ...column, target: { create: create === 'money' ? 'number' : 'text' } }
  })
}

/** Cột số viết kiểu `1.5` hay `1234.75` thì dấu chấm là dấu thập phân, không phải hàng nghìn. */
const usesDot = (rows: readonly SheetRow[], index: number) =>
  rows.some((row) => {
    const cell = row[index]
    return typeof cell === 'string' && /^-?\d+\.(\d{1,2}|\d{4,})$/.test(cell.trim())
  })

/** Các lựa chọn có trong file mà cột chưa có. */
export function missingChoices(
  rows: readonly SheetRow[],
  index: number,
  known: readonly Choice[] = [],
): NewChoice[] {
  const seen = new Set(known.map(({ name }) => foldText(name)))
  const fresh: NewChoice[] = []
  for (const row of rows) {
    const name = textOf(row[index]).slice(0, 80)
    if (!name || seen.has(foldText(name))) continue
    seen.add(foldText(name))
    const color = CHOICE_COLORS[(known.length + fresh.length + 1) % CHOICE_COLORS.length]
    fresh.push({ name, ...(color && { color }) })
    if (known.length + fresh.length > MAX_CHOICES) return []
  }
  return fresh
}

/** Khung cột cho bảng mới hoặc cho các cột thêm vào bảng có sẵn. */
export function newFields(
  rows: readonly SheetRow[],
  columns: readonly ImportColumn[],
  /** Đơn vị cho cột tiền mà trong file không có ký hiệu nào. */
  usual?: Currency,
): Map<number, NewField> {
  const made = new Map<number, NewField>()
  columns.forEach(({ name, target }, index) => {
    if (!target || !('create' in target)) return
    const field: NewField = { name, type: target.create }
    if (target.create === 'select') {
      field.choices = missingChoices(rows, index)
      // Quá nhiều kiểu khác nhau thì để dạng chữ.
      if (field.choices.length === 0) field.type = 'text'
    }
    if (target.create === 'money') {
      field.currency =
        guessCurrency(rows.slice(0, SAMPLE).map((row) => textOf(row[index]))) ?? usual
    }
    made.set(index, field.type === 'text' ? { name, type: 'text' } : field)
  })
  return made
}

export interface ImportRow {
  /** Dòng thứ mấy trong file, để chỉ đúng chỗ cần sửa. */
  line: number
  fields: RecordWrite['fields']
}

/** Các dòng sẵn sàng gửi lên. Ô trống được bỏ ra nên khi sửa dòng cũ thì không xóa gì. */
export function importRows(
  rows: readonly SheetRow[],
  header: number,
  fields: ReadonlyMap<number, Pick<Field, 'id' | 'type'> & { locked?: boolean }>,
  keyId?: string,
): ImportRow[] {
  const body = rows.slice(header + 1)
  const dotted = new Set(
    [...fields].flatMap(([index, { type }]) =>
      (type === 'number' || type === 'money') && usesDot(body, index) ? index : [],
    ),
  )
  const used = [...fields].filter(([, field]) => !isFixed(field) || field.id === keyId)
  return body.flatMap((row, offset) => {
    const cells: ImportRow['fields'] = {}
    for (const [index, { id }] of used) {
      const cell = row[index]
      if (cell === undefined || isBlank(cell)) continue
      const text = typeof cell === 'string' ? cell.trim().slice(0, MAX_CELL_LENGTH) : cell
      cells[id] =
        dotted.has(index) && typeof text === 'string' && /^-?\d+(\.\d+)?$/.test(text)
          ? Number(text)
          : text
    }
    return Object.keys(cells).length > 0 ? [{ line: header + 2 + offset, fields: cells }] : []
  })
}
