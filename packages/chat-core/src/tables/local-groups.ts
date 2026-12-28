import {
  type Field,
  isFileType,
  kindOf,
  MAX_GROUPS_SHOWN,
  type RecordGroups,
  type Sort,
  type TableRecord,
} from '@simple/contracts'
import { sumOf } from './local-query'
import { linksOf } from './values'

/** Gom theo cột này được. Cột liên kết gom theo tên của dòng đầu tiên được nối. */
export const isGroupable = ({ type }: Field) =>
  !isFileType(type) && type !== 'auto' && type !== 'location'

/** Giá trị nhóm của một dòng, viết như máy chủ trả về. */
function keyOf(row: TableRecord, field: Field): string | null {
  const cell = row.fields[field.id]
  if (field.type === 'link') return linksOf(cell)[0]?.title || null
  if (cell === undefined || cell === null) return kindOf(field) === 'check' ? 'false' : null
  const text = String(cell)
  return typeof cell === 'string' && text.length > 200 ? [...text].slice(0, 200).join('') : text
}

/** `rows` đã sắp xếp theo `groups`, nên các dòng cùng nhóm nằm liền nhau. Cùng kết quả với máy chủ. */
export function groupLocally(
  rows: readonly TableRecord[],
  groups: readonly Sort[],
  measures: readonly string[],
  fields: readonly Field[],
): RecordGroups | undefined {
  const by = groups.map(({ field: id }) => fields.find((field) => field.id === id))
  const known = by.filter((field) => field !== undefined)
  if (known.length < by.length) return undefined
  for (let levels = known.length; levels > 0; levels -= 1) {
    const found: { keys: (string | null)[]; rows: TableRecord[] }[] = []
    for (const row of rows) {
      const keys = known.slice(0, levels).map((field) => keyOf(row, field))
      const last = found.at(-1)
      if (last?.keys.every((key, index) => key === keys[index])) last.rows.push(row)
      else found.push({ keys, rows: [row] })
    }
    if (found.length > MAX_GROUPS_SHOWN) continue
    return {
      levels,
      exact: false,
      groups: found.map(({ keys, rows: own }) => ({
        keys,
        count: own.length,
        values: measures.map((id) => sumOf(own, id)),
      })),
    }
  }
  return { levels: 0, exact: false, groups: [] }
}
