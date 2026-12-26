import type { Field, FieldType } from '@simple/contracts'
import { type SQL, sql } from 'drizzle-orm'

/** Chữ được xếp theo thứ tự tiếng Việt: a, ă, â, b… */
const TEXT = 'text collate "vi-x-icu"'

/** Kiểu cột thật của từng loại. Cột liên kết nằm ở bảng `data_links`. */
const PG_TYPES: Record<Exclude<FieldType, 'link'>, string> = {
  text: TEXT,
  phone: TEXT,
  number: 'numeric',
  money: 'numeric(20,2)',
  select: 'uuid',
  person: 'uuid',
  date: 'date',
  check: 'boolean not null default false',
}
/** Kiểu của mảng tham số khi ghi nhiều dòng một lượt. */
export const ARRAY_TYPES: Record<Exclude<FieldType, 'link'>, string> = {
  text: 'text[]',
  phone: 'text[]',
  number: 'numeric[]',
  money: 'numeric[]',
  select: 'uuid[]',
  person: 'uuid[]',
  date: 'date[]',
  check: 'boolean[]',
}

const hex = (id: string) => id.replaceAll('-', '')

/** Tên lấy từ mã do máy sinh, không bao giờ từ chữ người dùng gõ. */
export const storeName = (tableId: string) => `t_${hex(tableId)}`
export const newColumnName = () => `c_${hex(crypto.randomUUID()).slice(0, 16)}`

export const storeOf = (tableId: string): SQL => sql`"data".${sql.identifier(storeName(tableId))}`

export const columnType = (type: FieldType) =>
  type === 'link' ? undefined : sql.raw(PG_TYPES[type])

/** Cột kèm chỗ lưu thật của nó. */
export interface StoredField extends Field {
  column: string | null
}

/** Chữ dài thì chỉ xếp theo phần đầu, vì chỉ mục của PostgreSQL không chứa được chữ quá dài. */
const SORT_LENGTH = 200

export const columnOf = (field: StoredField, prefix = ''): SQL => {
  if (!field.column) throw new Error(`Cột ${field.id} không có chỗ lưu`)
  return sql`${sql.raw(prefix)}${sql.identifier(field.column)}`
}

export const isTextual = ({ type }: Pick<Field, 'type'>) => type === 'text' || type === 'phone'

/** Biểu thức dùng cho cả câu sắp xếp lẫn chỉ mục, nên hai bên luôn khớp nhau. */
export const sortKey = (field: StoredField, prefix = ''): SQL =>
  isTextual(field)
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
