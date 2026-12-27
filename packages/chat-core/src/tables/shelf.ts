import type { TableRecord } from '@simple/contracts'
import type { Snapshots } from '../local-db'

/** Phần đầu của một danh sách, đủ để vẽ ngay khi mở lại. */
export interface RowsSnapshot {
  rows: TableRecord[]
  count: number
}

export interface RowShelf {
  load: (key: string) => Promise<RowsSnapshot | undefined>
  save: (key: string, snapshot: RowsSnapshot) => void
}

const KEPT = 60
export const rowsPrefix = (tableId: string) => `rows/${tableId}/`

/** Cất các danh sách vừa xem của một bảng xuống máy. `ready` xong thì bản của app đời cũ đã được bỏ. */
export const rowShelf = (
  snapshots: Snapshots,
  tableId: string,
  ready: () => Promise<unknown>,
  /** Bảng có phần gắn nhãn Mật thì không để lại gì trên máy. */
  allowed: () => boolean = () => true,
): RowShelf => ({
  load: async (key) => {
    if (!allowed()) return undefined
    try {
      await ready()
      const id = rowsPrefix(tableId) + key
      const body = (await snapshots.snapshots(id)).get(id)
      return body ? (JSON.parse(body) as RowsSnapshot) : undefined
    } catch {
      return undefined
    }
  },
  save: (key, snapshot) => {
    if (!allowed()) return
    snapshots
      .saveSnapshot(rowsPrefix(tableId) + key, JSON.stringify(snapshot))
      .then(() => snapshots.trimSnapshots('rows/', KEPT))
      .catch(() => {})
  },
})
