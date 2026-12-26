import type { Base, Table } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import { ApiError } from '../api'
import type { ChatEngine } from '../engine'
import { dataApi } from './api'

export interface DataState {
  /** `null` là chưa tải xong. */
  bases: Base[] | null
  /** `null` là không còn hoặc không được xem. */
  tables: Record<string, Table | null>
  error: unknown
}

/** Danh sách bộ dữ liệu và khung của các bảng đã mở. Quay lại mục Dữ liệu là thấy ngay. */
export class DataStore {
  readonly store = createStore<DataState>(() => ({ bases: null, tables: {}, error: undefined }))

  refreshBases = async () => {
    try {
      const { items } = await dataApi.bases()
      this.store.setState({ bases: items, error: undefined })
    } catch (error) {
      this.store.setState({ error })
    }
  }

  refreshTable = async (id: string) => {
    try {
      this.keep(await dataApi.table(id))
    } catch (error) {
      if (error instanceof ApiError && [400, 403, 404].includes(error.status)) this.forget(id)
      else this.store.setState({ error })
    }
  }

  keep(table: Table) {
    this.store.setState(({ tables }) => ({
      tables: { ...tables, [table.id]: table },
      error: undefined,
    }))
  }

  forget(id: string) {
    this.store.setState(({ tables }) => ({ tables: { ...tables, [id]: null } }))
  }
}

const stores = new WeakMap<ChatEngine, DataStore>()
export function dataStoreOf(engine: ChatEngine): DataStore {
  const known = stores.get(engine) ?? new DataStore()
  stores.set(engine, known)
  return known
}
