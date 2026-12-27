import type {
  CellValue,
  Condition,
  Filter,
  RecordGroups,
  Sort,
  TableRecord,
} from '@simple/contracts'
import { toInput } from './values'

export interface RowsQuery {
  filter: Filter
  /** Điều kiện luôn phải đúng, ví dụ chỉ một cột của Kanban. */
  also?: Condition[]
  sorts: Sort[]
  search: string
  /** Các cột cần tính tổng ở chân bảng. */
  measures: string[]
  /** Gom dòng theo các cột này. `sorts` phải bắt đầu bằng đúng các cột đó. */
  groups?: Sort[]
}
export const WHOLE: RowsQuery = {
  filter: { match: 'all', conditions: [] },
  sorts: [],
  search: '',
  measures: [],
}
export interface RowsState {
  /** `null` là chưa biết. */
  count: number | null
  sums: Record<string, number | null>
  /** Cây nhóm, khi câu hỏi có `groups`. `null` là chưa biết. */
  groups: RecordGroups | null
  /** Tăng mỗi khi có dòng mới tải về hoặc vừa đổi. */
  version: number
  /** Tăng mỗi khi đổi bộ lọc, cách sắp xếp hoặc chữ tìm: thứ tự dòng cũ không còn đúng. */
  round: number
  /** Đang có lần ghi chưa xong. */
  saving: number
  canUndo: boolean
  failed: boolean
}
export const FRESH: RowsState = {
  count: null,
  sums: {},
  groups: null,
  version: 0,
  round: 0,
  saving: 0,
  canUndo: false,
  failed: false,
}
export interface Timers {
  rows?: ReturnType<typeof setTimeout>
  sums?: ReturnType<typeof setTimeout>
}
/** Không lọc, không sắp xếp: dòng mới luôn nằm cuối bảng. */
export const isPlain = ({ filter, also, sorts, search }: RowsQuery) =>
  filter.conditions.length === 0 && !also?.length && sorts.length === 0 && !search
/** Giá trị cũ của vài ô, để gửi lên khi hoàn tác. */
export const restored = (rows: readonly TableRecord[], keys: readonly string[]) =>
  rows.map((row) => ({
    id: row.id,
    fields: Object.fromEntries(keys.map((key) => [key, toInput(row.fields[key])])),
  }))
/** Hai câu hỏi cùng khóa thì ra cùng một danh sách. */
export const keyOf = ({ filter, also, sorts, search, groups }: RowsQuery) =>
  JSON.stringify([filter, also ?? [], sorts, search, ...(groups ? [groups] : [])])

export type Cells = Record<string, CellValue>

/** Dòng sau khi sửa vài ô. Ô thành trống thì bỏ hẳn, giống như máy chủ trả về. */
export const merged = (row: TableRecord, cells: Cells): TableRecord => {
  const fields = { ...row.fields, ...cells }
  for (const [key, value] of Object.entries(fields)) if (value === null) delete fields[key]
  return { ...row, fields }
}

export const inputs = (cells: Cells) =>
  Object.fromEntries(Object.entries(cells).map(([key, value]) => [key, toInput(value)]))

/** Tổng của các cột sau khi thêm hoặc bớt một dòng. */
export const stepped = (sums: RowsState['sums'], row: TableRecord, step: 1 | -1) =>
  Object.fromEntries(
    Object.entries(sums).map(([id, sum]) => [id, (sum ?? 0) + step * Number(row.fields[id] ?? 0)]),
  )
