import type { Base, Table } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import { ApiError } from '../api'
import type { ChatEngine } from '../engine'
import type { Snapshots } from '../local-db'
import { dataApi } from './api'
import { reuse } from './reuse'
import { shapeOf } from './rows-of'
import { type RowShelf, rowShelf, rowsPrefix } from './shelf'
import { WholeTables } from './whole-tables'

const BASES = 'bases'
const VERSION = 'version'

const holdsSecret = (table: Table | null | undefined) =>
  table?.sensitivity === 'secret' ||
  Boolean(table?.fields.some(({ sensitivity }) => sensitivity === 'secret'))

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

  /** Chỉ có khi đã gọi `hydrate`. Trang nhúng thì chỉ nhớ trong lúc còn mở. */
  private ready: Promise<void> | undefined

  /** Phần bình luận của các dòng cũng phải bỏ theo bảng. */
  onDrop: ((tableId: string) => void) | undefined

  /** Các bảng nhỏ được giữ trọn trên máy. */
  readonly wholes: WholeTables

  constructor(private readonly snapshots: Snapshots) {
    this.wholes = new WholeTables({
      tableOf: (id) => this.store.getState().tables[id],
      allowed: (id) => !holdsSecret(this.store.getState().tables[id]),
      snapshots: () => (this.ready ? this.snapshots : undefined),
      refresh: (id) => this.refreshTable(id),
    })
  }

  /** Lấy lại những gì đã xem lần trước. App đổi phiên bản thì bỏ, vì cấu trúc có thể đã khác. */
  hydrate(version: string): Promise<void> {
    this.ready ??= this.restore(version).catch(() => {})
    return this.ready
  }

  private async restore(version: string) {
    const { snapshots } = this
    if ((await snapshots.snapshots(VERSION)).get(VERSION) !== version) {
      await Promise.all(
        ['rows/', 'whole', 'table/', 'room/', 'chart', BASES].map((prefix) =>
          snapshots.dropSnapshots(prefix),
        ),
      )
      await snapshots.saveSnapshot(VERSION, version)
      return
    }
    const [kept, tables] = await Promise.all([
      snapshots.snapshots(BASES),
      snapshots.snapshots('table/'),
    ])
    const body = kept.get(BASES)
    const known = [...tables.values()].map((item) => JSON.parse(item) as Table)
    this.store.setState((state) => ({
      bases: state.bases ?? (body ? (JSON.parse(body) as Base[]) : null),
      // Phần vừa tải về trong lúc chờ thì mới hơn.
      tables: { ...Object.fromEntries(known.map((table) => [table.id, table])), ...state.tables },
    }))
  }

  remember(key: string, value: unknown) {
    if (this.ready) void this.snapshots.saveSnapshot(key, JSON.stringify(value)).catch(() => {})
  }

  /** Các bản đã nhớ có mã bắt đầu bằng `prefix`. Không nhớ xuống máy thì luôn rỗng. */
  async recall<T>(prefix: string): Promise<T[]> {
    if (!this.ready) return []
    await this.ready
    const found = await this.snapshots.snapshots(prefix).catch(() => new Map<string, string>())
    return [...found.values()].map((body) => JSON.parse(body) as T)
  }

  discard(prefix: string) {
    if (this.ready) void this.snapshots.dropSnapshots(prefix).catch(() => {})
  }

  trim(prefix: string, keep: number) {
    if (this.ready) void this.snapshots.trimSnapshots(prefix, keep).catch(() => {})
  }

  shelfOf(tableId: string): RowShelf | undefined {
    const { ready } = this
    return (
      ready &&
      rowShelf(
        this.snapshots,
        tableId,
        () => ready,
        () => !holdsSecret(this.store.getState().tables[tableId]),
      )
    )
  }

  refreshBases = async () => {
    try {
      const { items } = await dataApi.bases()
      const before = this.store.getState().bases
      const bases = reuse(before, items)
      const left = new Set(bases.flatMap(({ tables }) => tables.map(({ id }) => id)))
      for (const { id } of before?.flatMap(({ tables }) => tables) ?? []) {
        if (!left.has(id)) this.drop(id)
      }
      if (bases !== before) this.remember(BASES, bases)
      this.store.setState({ bases, error: undefined })
    } catch (error) {
      this.store.setState({ error })
    }
  }

  /** Con trỏ vừa đưa tới tên bảng: lấy sẵn khung của nó, bấm vào chỉ còn phải tải dòng. */
  glance(id: string) {
    if (!(id in this.store.getState().tables)) void this.refreshTable(id)
  }

  refreshTable = async (id: string) => {
    try {
      this.keep(await dataApi.table(id))
    } catch (error) {
      if (error instanceof ApiError && [400, 403, 404].includes(error.status)) this.forget(id)
      else this.store.setState({ error })
    }
  }

  keep(next: Table) {
    const before = this.store.getState().tables[next.id]
    const table = reuse(before, next)
    if (table !== before) this.remember(`table/${table.id}`, table)
    let redone = false
    // Đổi cột, che cột hay gắn nhãn Mật thì các dòng đã cất không còn được giữ.
    if (before && (shapeOf(before) !== shapeOf(table) || holdsSecret(table))) {
      this.discard(rowsPrefix(table.id))
      redone = true
    }
    this.store.setState(({ tables }) => ({
      tables: table === before ? tables : { ...tables, [table.id]: table },
      error: undefined,
    }))
    if (redone) this.wholes.reset(table.id)
  }

  /** Không còn được xem thì không để lại gì trên máy. */
  private drop(id: string) {
    this.discard(`table/${id}`)
    this.discard(rowsPrefix(id))
    this.wholes.reset(id)
    this.onDrop?.(id)
  }

  forget(id: string) {
    this.drop(id)
    this.store.setState(({ tables }) => ({ tables: { ...tables, [id]: null } }))
  }
}

const stores = new WeakMap<ChatEngine, DataStore>()
export function dataStoreOf(engine: ChatEngine): DataStore {
  const known = stores.get(engine)
  if (known) return known
  const store = new DataStore(engine.snapshots)
  engine.onData(store.wholes.receive)
  stores.set(engine, store)
  return store
}
