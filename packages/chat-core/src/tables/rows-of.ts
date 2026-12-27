import type { Table } from '@simple/contracts'
import { dataApi } from './api'
import type { DataStore } from './data-store'
import { TableRows } from './rows'

const shelves = new WeakMap<DataStore, Map<string, TableRows>>()

/**
 * Các dòng đang giữ của một bảng. Đổi bảng hay đổi cách xem rồi quay lại là thấy ngay, còn danh sách
 * và trang của từng dòng dùng chung một bản. `lane` là một cột của Kanban, giữ riêng.
 */
export function rowsOf(
  data: DataStore,
  tableId: string,
  report: (error: unknown) => void,
  lane = '',
): TableRows {
  const shelf = shelves.get(data) ?? new Map<string, TableRows>()
  shelves.set(data, shelf)
  const key = tableId + lane
  const known =
    shelf.get(key) ??
    new TableRows(
      tableId,
      dataApi,
      report,
      lane ? undefined : data.shelfOf(tableId),
      data.wholes.of(tableId),
    )
  shelf.set(key, known)
  return known
}

/** Đổi kiểu cột hay công thức thì chuỗi này đổi theo. */
export const shapeOf = ({ fields }: Pick<Table, 'fields'>) =>
  fields.map(({ id, type, formula }) => id + type + (formula?.text ?? '')).join()
