import type { CellValue, Condition, Filter, Sort, TableRecord } from '@simple/contracts'
import { toInput } from './values'

export interface RowsQuery {
  filter: Filter
  /** Điều kiện luôn phải đúng, ví dụ chỉ một cột của Kanban. */
  also?: Condition[]
  sorts: Sort[]
  search: string
  /** Các cột cần tính tổng ở chân bảng. */
  measures: string[]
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
  /** Tăng mỗi khi có dòng mới tải về hoặc vừa đổi. */
  version: number
  /** Tăng mỗi khi đổi bộ lọc, cách sắp xếp hoặc chữ tìm: thứ tự dòng cũ không còn đúng. */
  round: number
  /** Đang có lần ghi chưa xong. */
  saving: number
  canUndo: boolean
  failed: boolean
}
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
