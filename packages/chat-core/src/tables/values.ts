import {
  type CellInput,
  type CellValue,
  type Field,
  type FileInfo,
  foldText,
  formatDate,
  formatLocation,
  formatMoney,
  formatNumber,
  guessCurrency,
  kindOf,
  type LinkedRecord,
  parseCheck,
  parseDate,
  parseLocation,
  parseNumber,
  type TableRecord,
} from '@simple/contracts'

export type NameOf = (personId: string) => string | undefined

export const linksOf = (value: CellValue | undefined): LinkedRecord[] =>
  Array.isArray(value) ? value.filter((item): item is LinkedRecord => 'title' in item) : []

/** Bấm một dòng trong bảng chọn: đang chọn thì bỏ. Cột chỉ chọn một thì dòng mới thay dòng cũ. */
export const toggleLink = (
  { single }: Pick<Field, 'single'>,
  linked: readonly LinkedRecord[],
  row: LinkedRecord,
): LinkedRecord[] =>
  linked.some(({ id }) => id === row.id)
    ? linked.filter(({ id }) => id !== row.id)
    : single
      ? [row]
      : [...linked, row]

export const filesOf = (value: CellValue | undefined): FileInfo[] =>
  Array.isArray(value) ? value.filter((item): item is FileInfo => 'mime' in item) : []

/** Giá trị đang hiện thành dạng máy chủ nhận. */
export const toInput = (value: CellValue | undefined): CellInput =>
  value === undefined ? null : Array.isArray(value) ? value.map(({ id }) => id) : value

/** Cột công thức được hiện và lọc như một cột thường cùng loại với kết quả. */
export const shownAs = (field: Field): Field =>
  field.type === 'formula' ? { ...field, type: kindOf(field) } : field

/** Chữ của một ô, dùng để hiện, để sửa và để chép sang Excel. */
export function cellText(
  field: Pick<Field, 'type' | 'choices'> & Partial<Pick<Field, 'formula'>>,
  value: CellValue | undefined,
  nameOf: NameOf,
  locale: 'vi' | 'en' = 'vi',
): string {
  if (value === null || value === undefined) return ''
  switch (kindOf(field)) {
    case 'number':
    case 'money':
      return formatNumber(Number(value), locale)
    case 'date':
      return formatDate(String(value))
    case 'check':
      return value === true ? '✓' : ''
    case 'select':
      return field.choices.find(({ id }) => id === value)?.name ?? ''
    case 'person':
      return nameOf(String(value)) ?? ''
    case 'link':
      return linksOf(value)
        .map(({ title }) => title ?? '…')
        .join(', ')
    case 'file':
    case 'image':
    case 'images':
      return filesOf(value)
        .map(({ name }) => name)
        .join(', ')
    default:
      return String(value)
  }
}

/** Chữ trong ô nhập lúc chưa bấm vào: số có dấu phân cách, ngày theo kiểu ngày/tháng/năm. */
export function editText(
  field: Pick<Field, 'type'> & Partial<Pick<Field, 'currency'>>,
  value: CellValue | undefined,
  locale: 'vi' | 'en',
) {
  if (value === null || value === undefined) return ''
  if (field.type === 'money') return formatMoney(Number(value), field.currency, locale)
  if (field.type === 'number') return formatNumber(Number(value), locale)
  return field.type === 'date' ? formatDate(String(value)) : String(value)
}

/**
 * Chữ lúc đang sửa. Số bỏ dấu phân cách: thêm một số 0 vào `1.400` mà còn dấu chấm thì thành
 * `1.4000`, đọc ra 1,4.
 */
export function typingText(
  field: Pick<Field, 'type'>,
  value: CellValue | undefined,
  locale: 'vi' | 'en',
) {
  if (typeof value !== 'number') return editText(field, value, locale)
  const text = value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    useGrouping: false,
    maximumFractionDigits: 10,
  })
  // Đúng ba số lẻ thì dễ bị đọc nhầm thành hàng nghìn.
  return /[.,]\d{3}$/.test(text) ? `${text}0` : text
}

export const NOT_READABLE = Symbol('không đọc được')

/** Đọc chữ người dùng gõ vào một ô. Các cột chọn từ danh sách không đi qua đây. */
export function readTyped(
  field: Pick<Field, 'type'>,
  text: string,
): CellValue | typeof NOT_READABLE {
  const trimmed = text.trim()
  if (field.type === 'check') return parseCheck(trimmed)
  if (!trimmed) return null
  if (field.type === 'number' || field.type === 'money') {
    return parseNumber(trimmed, field.type === 'money') ?? NOT_READABLE
  }
  if (field.type === 'date') return parseDate(trimmed) ?? NOT_READABLE
  if (field.type === 'location') {
    const found = parseLocation(trimmed)
    return found ? formatLocation(found) : NOT_READABLE
  }
  return trimmed
}

/** Hôm nay theo giờ của máy đang dùng. */
export function localToday(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Việc đã xong khi có cột lựa chọn đang ở mục được đánh dấu là xong. */
export const isDone = (fields: readonly Field[], { fields: cells }: TableRecord) =>
  fields.some(
    ({ type, id, choices }) =>
      type === 'select' && choices.some((choice) => choice.done && choice.id === cells[id]),
  )

export const isOverdue = (
  field: Field,
  record: TableRecord,
  fields: readonly Field[],
  today = localToday(),
) => {
  const value = record.fields[field.id]
  return (
    field.type === 'date' &&
    field.due &&
    typeof value === 'string' &&
    value < today &&
    !isDone(fields, record)
  )
}

const WIDTHS: Record<Field['type'], number> = {
  text: 190,
  number: 130,
  money: 160,
  select: 160,
  person: 170,
  date: 150,
  link: 220,
  check: 150,
  phone: 150,
  location: 210,
  file: 220,
  image: 130,
  images: 190,
  auto: 130,
  formula: 160,
}
export const defaultWidth = (field: Field, first: boolean) =>
  first ? 230 : field.type === 'date' && field.due ? 195 : WIDTHS[field.type]

/** Chép từ Excel là các ô cách nhau bằng tab. Ô có xuống dòng thì được bọc trong ngoặc kép. */
export function parseClipboard(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  const source = text.replaceAll('\r\n', '\n').replace(/\n$/, '')
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i] ?? ''
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') {
        cell += '"'
        i += 1
      } else quoted = false
    } else if (char === '"' && cell === '') quoted = true
    else if (char === '\t' || char === '\n') {
      rows.at(-1)?.push(cell)
      cell = ''
      if (char === '\n') rows.push([])
    } else cell += char
  }
  rows.at(-1)?.push(cell)
  return rows
}

const clip = (text: string) => (/[\t\n"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text)
export const toClipboard = (rows: readonly string[][]) =>
  rows.map((row) => row.map(clip).join('\t')).join('\n')

/** Hai số có nhiều số lẻ hoặc link bản đồ. `12, 5` thì chưa chắc là vị trí. */
const looksLikeLocation = (value: string) =>
  /^https?:|\.\d{3,}.*\.\d{3,}|°/.test(value) && parseLocation(value) !== null

/** Đoán loại cột từ các giá trị dán vào, để không phải chọn tay. */
export function guessType(
  values: readonly string[],
): 'text' | 'number' | 'money' | 'date' | 'phone' | 'location' {
  const filled = values.map((value) => value.trim()).filter(Boolean)
  if (filled.length === 0) return 'text'
  const every = (test: (value: string) => boolean) => filled.every(test)
  if (every((value) => /^(\+84|0)[\d .-]{8,14}$/.test(value))) return 'phone'
  if (every((value) => parseDate(value) !== null)) return 'date'
  if (every(looksLikeLocation)) return 'location'
  if (every((value) => parseNumber(value) !== null && !/^0\d/.test(value))) {
    return filled.some((value) => guessCurrency([value])) ? 'money' : 'number'
  }
  return 'text'
}

/** Bảng dán vào: dòng đầu là tên cột. Tên trống hoặc trùng thì được đặt lại. */
export function readPasted(text: string, unnamed: string) {
  const [head = [], ...rows] = parseClipboard(text).filter((row) => row.some((cell) => cell.trim()))
  const seen = new Set<string>()
  const names = head.map((cell, index) => {
    const base = cell.trim().slice(0, 70) || `${unnamed} ${index + 1}`
    let name = base
    for (let n = 2; seen.has(foldText(name)); n += 1) name = `${base} ${n}`
    seen.add(foldText(name))
    return name
  })
  const fields = names.map((name, index) => {
    const values = rows.map((row) => row[index] ?? '')
    const type = guessType(values)
    if (type !== 'money') return { name, type }
    const currency = guessCurrency(values)
    return index === 0 ? { name, type: 'number' as const } : { name, type, currency }
  })
  const records = rows.map((row) =>
    Object.fromEntries(names.map((name, index) => [name, row[index]?.trim() || null])),
  )
  return { fields, records }
}
