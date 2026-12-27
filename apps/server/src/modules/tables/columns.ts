import {
  type AutoFormat,
  type Field,
  type FieldType,
  type FileFieldType,
  isComputed,
  isFileType,
  kindOf,
} from '@simple/contracts'
import { type SQL, sql } from 'drizzle-orm'
import type { Compiled, Node } from './formula/ast'

/** Chữ được xếp theo thứ tự tiếng Việt: a, ă, â, b… */
const TEXT = 'text collate "vi-x-icu"'

/** Cột liên kết và các cột file không có cột thật, giá trị nằm ở bảng `data_links`. */
type Joined = 'link' | FileFieldType
type Plain = Exclude<FieldType, Joined | 'auto' | 'formula'>
export const isJoined = (type: FieldType): type is Joined => type === 'link' || isFileType(type)

/** Có cột thật trong bảng. Các loại khác nằm ở `data_links` hoặc được tính ra khi đọc. */
export const isStored = (type: FieldType): type is Plain => !isJoined(type) && !isComputed(type)

/** Kiểu cột thật của từng loại. */
const PG_TYPES: Record<Plain, string> = {
  text: TEXT,
  phone: TEXT,
  number: 'numeric',
  // Bốn số lẻ, vì có đơn vị viết ba số lẻ và giá lẻ như 0,0035 $. Cột cũ chỉ có hai.
  money: 'numeric(20,4)',
  select: 'uuid',
  person: 'uuid',
  date: 'date',
  check: 'boolean not null default false',
  // Vĩ độ, kinh độ viết thành chữ. Bản đồ đổi sang `point` bằng `pointOf`.
  location: 'text collate "C"',
}
/** Kiểu của mảng tham số khi ghi nhiều dòng một lượt. */
export const ARRAY_TYPES: Record<Plain, string> = {
  text: 'text[]',
  phone: 'text[]',
  number: 'numeric[]',
  money: 'numeric[]',
  select: 'uuid[]',
  person: 'uuid[]',
  date: 'date[]',
  check: 'boolean[]',
  location: 'text[]',
}

const hex = (id: string) => id.replaceAll('-', '')

/** Tên lấy từ mã do máy sinh, không bao giờ từ chữ người dùng gõ. */
export const storeName = (tableId: string) => `t_${hex(tableId)}`
export const newColumnName = () => `c_${hex(crypto.randomUUID()).slice(0, 16)}`

export const storeOf = (tableId: string): SQL => sql`"data".${sql.identifier(storeName(tableId))}`

export const columnType = (type: FieldType) =>
  isStored(type) ? sql.raw(PG_TYPES[type]) : undefined

/** Cột kèm chỗ lưu thật của nó. */
export interface StoredField extends Field {
  column: string | null
  /** Cây công thức như đã lưu. */
  node?: Node
  /** Công thức đã dịch. Không dịch được thì có `problem`. */
  compiled?: Compiled
  problem?: string
  /** Mọi cột mà công thức này tính từ, kể cả qua công thức khác và bảng khác. */
  uses?: { id: string; tableId: string }[]
}

/** Khóa của cột trong dòng đọc lên: cột thật, hoặc tên đặt cho công thức. */
export const slotOf = ({ id, type, column }: StoredField) =>
  type === 'formula' ? `f_${hex(id).slice(-20)}` : column

/** Chữ dài thì chỉ xếp theo phần đầu, vì chỉ mục của PostgreSQL không chứa được chữ quá dài. */
const SORT_LENGTH = 200

/** Số tự tăng tính từ thứ tự tạo, nên thêm cột vào bảng triệu dòng cũng có số ngay. */
const autoOf = ({ prefix: head, digits, start }: AutoFormat, prefix: string): SQL => {
  const number = sql`(${sql.raw(prefix)}seq + ${start - 1}::int)::text`
  return sql`(${head}::text || lpad(${number}, greatest(${digits}::int, length(${number})), '0'))`
}

export const columnOf = (field: StoredField, prefix = ''): SQL => {
  if (field.type === 'formula') {
    // Công thức có câu con nên phải nói rõ là cột của bảng nào.
    const own = prefix || `"data"."${storeName(field.tableId)}".`
    return field.compiled?.sql(own) ?? sql`null::text`
  }
  if (field.auto) return autoOf(field.auto, prefix)
  if (!field.column) throw new Error(`Cột ${field.id} không có chỗ lưu`)
  return sql`${sql.raw(prefix)}${sql.identifier(field.column)}`
}

/** Điểm `(vĩ độ, kinh độ)` của một cột vị trí. Viết giống hệt trong chỉ mục nên bản đồ dùng được nó. */
export const pointOf = (field: StoredField, prefix = ''): SQL =>
  sql`((${columnOf(field, prefix)})::point)`

export const isTextual = (field: Pick<Field, 'type' | 'formula'>) =>
  ['text', 'phone'].includes(kindOf(field))

/** Biểu thức dùng cho cả câu sắp xếp lẫn chỉ mục, nên hai bên luôn khớp nhau. */
export const sortKey = (field: StoredField, prefix = ''): SQL =>
  field.auto
    ? sql`${sql.raw(prefix)}seq`
    : isTextual(field)
      ? sql`left(${columnOf(field, prefix)}, ${sql.raw(String(SORT_LENGTH))})`
      : columnOf(field, prefix)

/** Các loại cột được tìm khi gõ vào ô tìm. */
export const SEARCHED: readonly FieldType[] = ['text', 'phone', 'number', 'money']

/** Chữ để tìm của một dòng, đã bỏ dấu. `partOf` cho biết lấy giá trị mới hay cũ của từng cột. */
export function searchText(
  fields: readonly StoredField[],
  partOf: (field: StoredField) => SQL = (field) => columnOf(field),
): SQL {
  const parts = fields
    .filter(({ type }) => SEARCHED.includes(type))
    .map((field) =>
      field.type === 'number' || field.type === 'money'
        ? sql`trim_scale(${partOf(field)})::text`
        : partOf(field),
    )
  if (parts.length === 0) return sql`''`
  return sql`coalesce(simple_search_key(concat_ws(' ', ${sql.join(parts, sql`, `)})), '')`
}
