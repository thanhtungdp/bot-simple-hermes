import {
  type Condition,
  type FieldType,
  type Filter,
  type FilterOp,
  foldText,
  kindOf,
  readAuto,
  type Sort,
  VIEWER,
} from '@simple/contracts'
import { type SQL, sql } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import {
  columnOf,
  type Directory,
  findField,
  isJoined,
  isTextual,
  readValue,
  type StoredField,
  searchText,
  sortKey,
} from '../tables'

export interface FilterContext {
  fields: readonly StoredField[]
  directory: Directory
  today: string
  /** Người đang xem, để hiểu điều kiện "là chính họ". Việc nền thì trống. */
  viewer?: string | null
  /** Có cột bị che với người gọi, nên ô tìm phải bỏ qua chữ của những cột đó. */
  veiled?: boolean
  /** Tên của dòng đầu tiên được nối, để xếp và gom theo cột liên kết. */
  titles?: ReadonlyMap<string, StoredField>
}

const COMPARE = { gt: '>', gte: '>=', lt: '<', lte: '<=' } as const
const ALWAYS: readonly FilterOp[] = ['empty', 'notEmpty']
const PICK: readonly FilterOp[] = [...ALWAYS, 'is', 'isNot', 'isAny', 'isNone']
const ORDERED: readonly FilterOp[] = [...ALWAYS, 'is', 'isNot', 'gt', 'gte', 'lt', 'lte']
const TEXT: readonly FilterOp[] = [...PICK, 'contains', 'notContains']

const OPS: Record<FieldType, readonly FilterOp[]> = {
  text: TEXT,
  phone: TEXT,
  number: ORDERED,
  money: ORDERED,
  date: [...ORDERED, 'overdue', 'today', 'next7', 'thisMonth'],
  select: PICK,
  person: PICK,
  check: ['is', 'isNot'],
  location: [...ALWAYS, 'is', 'isNot'],
  link: [...ALWAYS, 'is', 'isAny', 'contains'],
  file: ALWAYS,
  image: ALWAYS,
  images: ALWAYS,
  /** Công thức lọc theo loại kết quả, xem `kindOf`. */
  formula: ALWAYS,
  auto: ['is', 'isNot', 'isAny', 'isNone', 'gt', 'gte', 'lt', 'lte'],
}

/** Chữ người dùng gõ có thể chứa `%` hoặc `_`, phải hiểu đúng là chữ. */
export const likePattern = (text: string) =>
  `%${foldText(text).replaceAll(/[\\%_]/g, (char) => `\\${char}`)}%`

const listOf = (value: Condition['value']) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value]

/** Việc chưa xong: không cột lựa chọn nào đang ở mục được đánh dấu là xong. */
const notDone = (fields: readonly StoredField[]): SQL[] =>
  fields.flatMap((field) => {
    const done = field.choices.filter((choice) => choice.done).map(({ id }) => id)
    if (field.type !== 'select' || done.length === 0) return []
    const column = columnOf(field)
    return [sql`(${column} is null or ${column} <> all(${sql.param(done)}::uuid[]))`]
  })

function dateRange(op: FilterOp, column: SQL, { today, fields }: FilterContext): SQL | undefined {
  const day = sql`${today}::date`
  switch (op) {
    case 'overdue':
      return sql.join([sql`${column} < ${day}`, ...notDone(fields)], sql` and `)
    case 'today':
      return sql`${column} = ${day}`
    case 'next7':
      return sql`${column} >= ${day} and ${column} < ${day} + 7`
    case 'thisMonth':
      return sql`${column} >= date_trunc('month', ${day})::date
        and ${column} < (date_trunc('month', ${day}) + interval '1 month')::date`
    default:
      return undefined
  }
}

const NOBODY = '00000000-0000-0000-0000-000000000000'
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Lọc theo dòng được liên kết, nhận mã dòng. Cột file chỉ xét có hay không. */
function linkCondition(field: StoredField, op: FilterOp, values: readonly unknown[]): SQL {
  const linked = (more: SQL = sql``) =>
    sql`exists (select 1 from data_links l where l.field_id = ${field.id} and l.from_id = t.id ${more})`
  if (op === 'empty') return sql`not ${linked()}`
  if (op === 'notEmpty') return linked()
  const ids = values.map(String)
  if (ids.length === 0 || ids.some((id) => !UUID.test(id))) {
    throw new AppError('bad_request', `Cột ${field.name}: lọc liên kết cần mã của dòng`)
  }
  return linked(sql`and l.to_id = any(${sql.param(ids)}::uuid[])`)
}

function condition(input: Condition, context: FilterContext): SQL {
  const field = findField(context.fields, input.field)
  const { op } = input
  const allowed = OPS[kindOf(field)]
  if (!allowed.includes(op)) {
    throw new AppError(
      'bad_request',
      `Cột ${field.name} không lọc được bằng ${op}. Dùng: ${allowed.join(', ')}`,
    )
  }
  const raw = listOf(input.value)
  if (isJoined(field.type)) return linkCondition(field, op, raw)

  // Số tự tăng so bằng thứ tự tạo, có sẵn chỉ mục.
  const column = field.auto ? sortKey(field, 't.') : columnOf(field, 't.')
  if (op === 'empty') return sql`${column} is null`
  if (op === 'notEmpty') return sql`${column} is not null`
  const range = dateRange(op, column, context)
  if (range) return range

  if (op === 'contains' || op === 'notContains') {
    const pattern = likePattern(String(raw[0] ?? ''))
    const has = sql`simple_search_key(${column}) like ${pattern}`
    // Vế đầu dùng được chỉ mục tìm kiếm, vế sau mới xét đúng cột này.
    if (field.type === 'formula' && op === 'contains') return has
    return op === 'contains'
      ? sql`(t.search like ${pattern} and ${has})`
      : sql`(${column} is null or not ${has})`
  }

  const values = raw.map((item) => {
    if (field.type === 'person' && item === VIEWER) return context.viewer ?? NOBODY
    const reading = readValue(field, item, context.directory)
    if ('problem' in reading) throw new AppError('bad_request', `${field.name}: ${reading.problem}`)
    return reading.value
  })
  const [value] = values
  if (value === undefined || (value === null && op !== 'is' && op !== 'isNot')) {
    throw new AppError('bad_request', `Cột ${field.name}: điều kiện ${op} cần một giá trị`)
  }
  if (op in COMPARE) {
    return sql`${column} ${sql.raw(COMPARE[op as keyof typeof COMPARE])} ${value}`
  }
  const matches = values.map((item) => {
    if (item === null) return sql`${column} is null`
    // Chữ được so qua phần đầu để dùng được chỉ mục.
    return isTextual(field)
      ? sql`(${sortKey(field, 't.')} = left(${item}, 200) and ${column} = ${item})`
      : sql`${column} = ${item}`
  })
  const any = sql`(${sql.join(matches, sql` or `)})`
  return op === 'is' || op === 'isAny' ? any : sql`(${any}) is not true`
}

/** Chữ tìm là số của cột tự tăng nào thì ra thứ tự tạo của dòng đó. Có phần đầu thì phải gõ đủ. */
export const autoSeqs = (fields: readonly StoredField[], word: string): number[] =>
  fields.flatMap(({ auto }) => {
    if (!auto || !foldText(word).startsWith(foldText(auto.prefix))) return []
    return readAuto(auto, word) ?? []
  })

export const wordsOf = (search = '') => search.split(/\s+/).filter(Boolean)

/** Phần `where` cho một bảng được đặt tên là `t`. */
export function whereOf(
  context: FilterContext,
  { filter, search, linked = [] }: { filter?: Filter; search?: string; linked?: readonly string[] },
): SQL {
  const parts: SQL[] = [sql`t.deleted_at is null`]
  if (filter && filter.conditions.length > 0) {
    const conditions = filter.conditions.map((item) => sql`(${condition(item, context)})`)
    parts.push(sql`(${sql.join(conditions, filter.match === 'any' ? sql` or ` : sql` and `)})`)
  }
  // Mỗi từ xét riêng nên gõ "tung kho" vẫn ra "Kho anh Tùng".
  const words = wordsOf(search)
  if (words.length > 0) {
    const own = sql.join(
      words.map((word) => {
        const seqs = autoSeqs(context.fields, word)
        const pattern = likePattern(word)
        // `t.search` gồm cả cột bị che: dùng nó để tìm nhanh, rồi xét lại chỉ trên cột được xem.
        const inText = context.veiled
          ? sql`(t.search like ${pattern} and ${searchText(context.fields, (field) =>
              columnOf(field, 't.'),
            )} like ${pattern})`
          : sql`t.search like ${pattern}`
        return seqs.length > 0
          ? sql`(${inText} or t.seq = any(${sql.param(seqs)}::bigint[]))`
          : inText
      }),
      sql` and `,
    )
    parts.push(
      linked.length > 0 ? sql`((${own}) or t.id = any(${sql.param([...linked])}::uuid[]))` : own,
    )
  }
  return sql.join(parts, sql` and `)
}

/** Biểu thức xếp thứ tự của một cột, khi giá trị của cột đã có sẵn trong `value`. */
export function rankOf(
  { directory }: Pick<FilterContext, 'directory'>,
  field: StoredField,
  value: SQL,
): SQL {
  const order = field.type === 'select' ? field.choices.map(({ id }) => id) : undefined
  const ids = field.type === 'person' ? directory.sorted : order
  return ids ? sql`array_position(${sql.param(ids)}::uuid[], ${value})` : value
}

/** Cột dùng để sắp xếp. Cột liên kết thì là tên của dòng đầu tiên được nối. */
export function sortField({ fields, titles }: FilterContext, ref: string): StoredField {
  const field = findField(fields, ref)
  if (!isJoined(field.type)) return field
  const title = titles?.get(field.id)
  if (title) return title
  throw new AppError('bad_request', `Không sắp xếp được theo cột ${field.name}`)
}

/** Ô trống luôn đứng cuối. Dòng bằng nhau thì theo thứ tự tạo, nên cuộn không bị nhảy. */
export function orderOf(context: FilterContext, sorts: readonly Sort[]): SQL {
  const parts = sorts.map(({ field: ref, desc }) => {
    const field = sortField(context, ref)
    const key = rankOf(context, field, sortKey(field, 't.'))
    return sql`${key} ${sql.raw(desc ? 'desc' : 'asc')} nulls last`
  })
  return sql.join([...parts, sql`t.seq`], sql`, `)
}
