import {
  type Condition,
  type Field,
  type FilterOp,
  foldText,
  isFileType,
  kindOf,
  type RecordQuery,
  readAuto,
  type Table,
  type TableRecord,
  VIEWER,
} from '@simple/contracts'
import { filesOf, linksOf } from './values'

/**
 * Lọc, tìm và sắp xếp ngay trên máy cho bảng đã giữ trọn. Phải ra đúng y như máy chủ, nên chỗ nào
 * không chắc giống thì trả về `undefined` để hỏi máy chủ. Có kiểm thử chạy cùng một câu hỏi ở cả hai
 * bên: `apps/server/test/local-query.test.ts`.
 */
export type Question = Pick<RecordQuery, 'filter' | 'also' | 'sorts' | 'search' | 'today'>
export interface Asker {
  table: Pick<Table, 'fields'>
  /** Người đang xem, cho điều kiện "là chính họ". */
  viewer: string | null
  /** Khung của bảng được liên kết, để biết tên dòng của nó tìm được theo cách nào. */
  tableOf: (id: string) => Pick<Table, 'fields'> | null | undefined
  /** So hai chữ theo thứ tự tiếng Việt. Máy nào không có đúng bộ quy tắc của máy chủ thì bỏ trống. */
  compare?: ((a: string, b: string) => number) | undefined
}
type Test = (row: TableRecord) => boolean

const TEXT = ['text', 'phone']
const NUMBERS = ['number', 'money']
const SEARCHED = [...TEXT, ...NUMBERS]
const ISO = /^\d{4}-\d{2}-\d{2}$/
/** Máy chủ chỉ xếp chữ theo phần đầu này. */
const SORT_LENGTH = 200

const addDays = (iso: string, days: number) => {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const RANGES: Partial<Record<FilterOp, (day: string, today: string) => boolean>> = {
  overdue: (day, today) => day < today,
  today: (day, today) => day === today,
  next7: (day, today) => day >= today && day < addDays(today, 7),
  thisMonth: (day, today) => day.slice(0, 7) === today.slice(0, 7),
}
const COMPARE: Partial<
  Record<FilterOp, (a: string | number | boolean, b: string | number) => boolean>
> = {
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
}

/** Giá trị trong bộ lọc phải đúng dạng đã lưu. Dạng khác thì để máy chủ đọc. */
function fits(field: Field, value: unknown): boolean {
  const kind = kindOf(field)
  // Cột đánh dấu không bao giờ trống, nên trống ở đó phải để máy chủ hiểu.
  if (value === null) return kind !== 'check'
  if (NUMBERS.includes(kind)) return typeof value === 'number'
  if (kind === 'check') return typeof value === 'boolean'
  if (typeof value !== 'string') return false
  if (kind === 'date') return ISO.test(value)
  if (kind === 'select') return field.choices.some(({ id }) => id === value)
  if (kind === 'text') return value !== '' && value === value.trim()
  return kind === 'person'
}

function testOf(
  { field: id, op, value }: Condition,
  asker: Asker,
  today: string,
): Test | undefined {
  const { fields } = asker.table
  const field = fields.find((item) => item.id === id)
  if (!field) return undefined
  const kind = kindOf(field)
  const wanted = value === undefined ? [] : Array.isArray(value) ? value : [value]
  if (kind === 'link' || isFileType(kind)) {
    const read = (row: TableRecord): { id: string }[] =>
      kind === 'link' ? linksOf(row.fields[id]) : filesOf(row.fields[id])
    if (op === 'empty') return (row) => read(row).length === 0
    if (op === 'notEmpty') return (row) => read(row).length > 0
    if (kind !== 'link' || !['is', 'isAny'].includes(op) || wanted.length === 0) return undefined
    return (row) => read(row).some((link) => wanted.includes(link.id))
  }
  const read = (row: TableRecord) => {
    const cell = field.auto ? row.seq : row.fields[id]
    return cell === undefined || cell === null || Array.isArray(cell) ? null : cell
  }
  if (op === 'empty') return (row) => read(row) === null
  if (op === 'notEmpty') return (row) => read(row) !== null

  const range = RANGES[op]
  if (range) {
    if (kind !== 'date') return undefined
    const selects = fields.filter(({ type }) => type === 'select')
    const done = new Set(
      selects.flatMap(({ choices }) => choices.filter((choice) => choice.done).map((c) => c.id)),
    )
    return (row) => {
      const day = read(row)
      if (typeof day !== 'string' || !range(day, today)) return false
      return op !== 'overdue' || !selects.some((item) => done.has(String(row.fields[item.id])))
    }
  }
  if (op === 'contains' || op === 'notContains') {
    if (!TEXT.includes(kind)) return undefined
    const word = foldText(String(wanted[0] ?? ''))
    const has: Test = (row) => foldText(String(read(row) ?? '')).includes(word)
    if (op === 'notContains') return (row) => read(row) === null || !has(row)
    return (row) => read(row) !== null && has(row)
  }

  const values = wanted.map((item): string | number | boolean | null | undefined => {
    if (field.auto) return readAuto(field.auto, String(item)) ?? undefined
    if (kind === 'person' && item === VIEWER) return asker.viewer ?? undefined
    return fits(field, item) ? item : undefined
  })
  const [first] = values
  if (first === undefined || values.includes(undefined)) return undefined
  const compare = COMPARE[op]
  if (compare) {
    if (first === null || typeof first === 'boolean' || TEXT.includes(kind)) return undefined
    return (row) => {
      const cell = read(row)
      return cell !== null && compare(cell, first)
    }
  }
  if (!['is', 'isNot', 'isAny', 'isNone'].includes(op)) return undefined
  // Kết quả phép chia có nhiều số lẻ hơn máy người dùng giữ được, so bằng nhau thì có thể lệch.
  if (field.type === 'formula' && NUMBERS.includes(kind)) return undefined
  const any: Test = (row) => values.includes(read(row))
  return op === 'is' || op === 'isAny' ? any : (row) => !any(row)
}

/** Chữ tìm được của mỗi dòng, chỉ bỏ dấu một lần. Dòng đổi thì là một dòng mới. */
const folded = new WeakMap<TableRecord, string>()
function textOf(row: TableRecord, fields: readonly Field[]) {
  const known = folded.get(row)
  if (known !== undefined) return known
  const parts = fields.map(({ id, type }) =>
    SEARCHED.includes(type) ? String(row.fields[id] ?? '') : '',
  )
  const text = foldText(parts.join(' '))
  folded.set(row, text)
  return text
}

function searchOf(search: string | undefined, asker: Asker): Test | undefined {
  const { fields } = asker.table
  const words = (search ?? '').split(/\s+/).filter(Boolean)
  const wanted = words.map((word) => ({
    text: foldText(word),
    seqs: fields.flatMap(({ auto }) =>
      auto && foldText(word).startsWith(foldText(auto.prefix)) ? (readAuto(auto, word) ?? []) : [],
    ),
  }))
  const links: ((row: TableRecord) => boolean)[] = []
  for (const field of words.length > 0 ? fields : []) {
    if (field.type !== 'link') continue
    const target = asker.tableOf(field.linkTableId ?? '')
    if (target === undefined) return undefined
    // Bảng kia không được xem thì tên dòng cũng không hiện, nên không có gì để tìm.
    const primary = target?.fields[0]
    if (!primary) continue
    const titles = (row: TableRecord) => linksOf(row.fields[field.id]).flatMap((l) => l.title ?? [])
    const { auto } = primary
    if (auto) {
      const [word = ''] = words
      const starts = foldText(word).startsWith(foldText(auto.prefix))
      const seq = words.length === 1 && starts ? readAuto(auto, word) : null
      if (seq === null) continue
      links.push((row) => titles(row).some((title) => readAuto(auto, title) === seq))
    } else if (TEXT.includes(kindOf(primary))) {
      links.push((row) =>
        titles(row).some((title) => {
          const name = foldText(title)
          return wanted.every(({ text }) => name.includes(text))
        }),
      )
    }
  }
  return (row) => {
    const text = textOf(row, fields)
    const own = wanted.every((word) => text.includes(word.text) || word.seqs.includes(row.seq))
    return own || links.some((linked) => linked(row))
  }
}

type Order = (a: TableRecord, b: TableRecord) => number

/** Cột liên kết xếp theo tên của dòng đầu tiên được nối. Tên không phải chữ thì để máy chủ xếp. */
function titleOrder(field: Field, desc: boolean, { tableOf, compare }: Asker): Order | undefined {
  const primary = tableOf(field.linkTableId ?? '')?.fields[0]
  if (!primary || !compare || !TEXT.includes(primary.type)) return undefined
  const titleOf = (row: TableRecord) => linksOf(row.fields[field.id])[0]?.title || null
  return (a, b) => {
    const [one, two] = [titleOf(a), titleOf(b)]
    if (one === two) return 0
    if (one === null) return 1
    if (two === null) return -1
    return (desc ? -1 : 1) * (compare(one, two) || (one < two ? -1 : 1))
  }
}

function orderOf(id: string, desc: boolean, asker: Asker): Order | undefined {
  const { table, compare } = asker
  const field = table.fields.find((item) => item.id === id)
  if (!field) return undefined
  const kind = kindOf(field)
  if (kind === 'link') return titleOrder(field, desc, asker)
  // Người được xếp theo tên trong danh bạ của máy chủ, kể cả người đã nghỉ.
  if (kind === 'person' || isFileType(kind)) return undefined
  const isText = TEXT.includes(kind)
  if (isText && !compare) return undefined
  const places = new Map(field.choices.map((choice, index) => [choice.id, index]))
  const keys = new Map<TableRecord, string | number | null>()
  const keyOf = (row: TableRecord) => {
    const known = keys.get(row)
    if (known !== undefined) return known
    const cell = field.auto ? row.seq : (row.fields[id] ?? null)
    const key =
      cell === null || Array.isArray(cell)
        ? null
        : kind === 'select'
          ? (places.get(String(cell)) ?? null)
          : typeof cell === 'boolean'
            ? Number(cell)
            : isText
              ? [...String(cell).slice(0, SORT_LENGTH * 2)].slice(0, SORT_LENGTH).join('')
              : cell
    keys.set(row, key)
    return key
  }
  const way = desc ? -1 : 1
  return (a, b) => {
    const [one, two] = [keyOf(a), keyOf(b)]
    if (one === two) return 0
    if (one === null) return 1
    if (two === null) return -1
    const text = isText && compare ? compare(String(one), String(two)) : 0
    if (text !== 0) return way * text
    return way * (one < two ? -1 : 1)
  }
}

/** `rows` xếp theo thứ tự tạo. Trả về `undefined` khi câu hỏi này phải để máy chủ trả lời. */
export function askLocally(
  rows: readonly TableRecord[],
  { filter, also = [], sorts = [], search, today }: Question,
  asker: Asker,
): readonly TableRecord[] | undefined {
  if (!today) return undefined
  const tests: Test[] = []
  const main = (filter?.conditions ?? []).map((item) => testOf(item, asker, today))
  const more = also.map((item) => testOf(item, asker, today))
  const found = search?.trim() ? searchOf(search, asker) : () => true
  const orders = sorts.map(({ field, desc }) => orderOf(field, desc ?? false, asker))
  const known = (item: unknown) => item !== undefined
  if (!found || ![...main, ...more, ...orders].every(known)) return undefined
  const must = main as Test[]
  if (must.length > 0) {
    tests.push(
      filter?.match === 'any'
        ? (row) => must.some((test) => test(row))
        : (row) => must.every((test) => test(row)),
    )
  }
  tests.push(...(more as Test[]))
  if (search?.trim()) tests.push(found)
  const kept = tests.length > 0 ? rows.filter((row) => tests.every((test) => test(row))) : rows
  if (orders.length === 0) return kept
  return [...kept].sort((a, b) => {
    for (const order of orders as Order[]) {
      const difference = order(a, b)
      if (difference !== 0) return difference
    }
    return a.seq - b.seq
  })
}

/** Tổng của một cột, cộng theo phần thập phân để 0,1 cộng 0,2 ra đúng 0,3. */
export function sumOf(rows: readonly TableRecord[], id: string): number | null {
  let digits = 0
  const values: number[] = []
  for (const { fields } of rows) {
    const value = fields[id]
    if (typeof value !== 'number') continue
    values.push(value)
    digits = Math.max(digits, String(value).split('.')[1]?.length ?? 0)
  }
  if (values.length === 0) return null
  return Number(values.reduce((sum, value) => sum + value, 0).toFixed(Math.min(digits, 10)))
}
