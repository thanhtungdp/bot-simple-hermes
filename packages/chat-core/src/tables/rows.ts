import type {
  CellInput,
  CellValue,
  Condition,
  Filter,
  RecordSummary,
  Sort,
  TableRecord,
} from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import type { DataApi, RecordWrite } from './api'
import { BLOCK, putIn, takeOut } from './row-blocks'
import { localToday, toInput } from './values'

const MAX_BLOCKS = 40
const AT_ONCE = 3
/** Máy chủ nhận nhiều nhất chừng này dòng mỗi lần ghi. */
const WRITE_BATCH = 500
/** Bảng lớn thì tổng đếm được dùng chung trong vài giây, nên hỏi lại sớm cũng chỉ ra số cũ. */
const BIG = 50_000

export interface RowsQuery {
  filter: Filter
  /** Điều kiện luôn phải đúng, ví dụ chỉ một cột của Kanban. */
  also?: Condition[]
  sorts: Sort[]
  search: string
  /** Các cột cần tính tổng ở chân bảng. */
  measures: string[]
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

/**
 * Các dòng của một bảng đang mở. Màn hình báo đang xem từ đâu tới đâu, phần này tải đúng chỗ đó.
 * Sửa thì hiện ngay rồi mới gửi, máy chủ từ chối thì trả lại như cũ.
 */
export class TableRows {
  readonly store = createStore<RowsState>(() => ({
    count: null,
    sums: {},
    version: 0,
    round: 0,
    saving: 0,
    canUndo: false,
    failed: false,
  }))
  private query: RowsQuery = {
    filter: { match: 'all', conditions: [] },
    sorts: [],
    search: '',
    measures: [],
  }
  private blocks = new Map<number, TableRecord[]>()
  private stale = new Set<number>()
  private loading = new Set<number>()
  /** Đổi bộ lọc là sang lượt mới, kết quả của lượt cũ về trễ thì bỏ. */
  private round = 0
  private shown: [number, number] = [0, 0]
  /** Đang có thẻ được dời đi. `moves` tăng mỗi lần dời, để bỏ các câu trả lời hỏi từ trước đó. */
  private holds = 0
  private moves = 0
  private pending = new Map<string, Cells>()
  private tail: Promise<unknown> = Promise.resolve()
  private undos: (() => Promise<void>)[] = []
  private timers: { rows?: ReturnType<typeof setTimeout>; sums?: ReturnType<typeof setTimeout> } =
    {}
  private closed = false

  constructor(
    readonly tableId: string,
    private readonly api: DataApi,
    private readonly report: (error: unknown) => void,
  ) {}

  open(query: RowsQuery, estimate?: number) {
    this.closed = false
    this.query = query
    this.round += 1
    this.blocks.clear()
    this.stale.clear()
    this.loading.clear()
    this.shown = [0, BLOCK - 1]
    this.store.setState(({ version }) => ({
      count: this.isPlain && estimate !== undefined ? estimate : null,
      sums: {},
      version: version + 1,
      round: this.round,
      failed: false,
    }))
    void this.loadSums()
    this.pump()
  }

  close() {
    this.closed = true
    clearTimeout(this.timers.rows)
    clearTimeout(this.timers.sums)
    // Quên hẹn giờ đã hủy, nếu không thì mở lại sẽ không bao giờ hẹn tiếp.
    this.timers = {}
  }

  /** Không lọc, không sắp xếp: dòng mới luôn nằm cuối bảng. */
  private get isPlain() {
    const { filter, also, sorts, search } = this.query
    return filter.conditions.length === 0 && !also?.length && sorts.length === 0 && !search
  }

  rowAt = (index: number): TableRecord | undefined =>
    this.blocks.get(Math.floor(index / BLOCK))?.[index % BLOCK]

  find(id: string): TableRecord | undefined {
    for (const block of this.blocks.values()) {
      const found = block.find((row) => row.id === id)
      if (found) return found
    }
    return undefined
  }

  show(from: number, to: number) {
    if (this.shown[0] === from && this.shown[1] === to) return
    this.shown = [from, to]
    this.pump()
  }

  /** Cuộn nhanh qua thì chỉ tải chỗ dừng lại, không tải mọi khối đi ngang. */
  private pump() {
    if (this.holds > 0) return
    const [from, to] = this.shown
    const { count } = this.store.getState()
    const last = Math.floor(Math.min(to, (count ?? BLOCK) - 1) / BLOCK)
    for (let block = Math.floor(Math.max(0, from) / BLOCK); block <= last; block += 1) {
      if (this.loading.size >= AT_ONCE) return
      if (this.loading.has(block)) continue
      if (!this.blocks.has(block) || this.stale.has(block)) void this.load(block)
    }
  }

  private page(offset: number, limit: number) {
    const { filter, also, sorts, search } = this.query
    return this.api.query({
      tableId: this.tableId,
      filter,
      also,
      sorts,
      search: search || undefined,
      today: localToday(),
      offset,
      limit,
    })
  }

  private async load(block: number) {
    const { round, moves } = this
    this.loading.add(block)
    this.stale.delete(block)
    try {
      const { items } = await this.page(block * BLOCK, BLOCK)
      if (round !== this.round || this.closed) return
      if (moves !== this.moves) {
        this.loading.delete(block)
        this.stale.add(block)
        return this.pump()
      }
      this.blocks.set(
        block,
        items.map((row) => this.withPending(row)),
      )
      this.trim()
      // Khối cuối cho biết luôn số dòng, không đợi lần đếm riêng để danh sách khỏi thiếu hay thừa.
      const isLast = items.length < BLOCK && (items.length > 0 || block === 0)
      this.store.setState(({ version, count }) => ({
        version: version + 1,
        failed: false,
        count: isLast ? block * BLOCK + items.length : count,
      }))
    } catch (error) {
      if (round !== this.round || this.closed) return
      // Không tự thử lại liên tục khi mất mạng. Cuộn hoặc nối lại được thì tải tiếp.
      if (!this.blocks.has(block) && !this.store.getState().failed) this.report(error)
      this.store.setState({ failed: true })
      this.loading.delete(block)
      return
    }
    this.loading.delete(block)
    this.pump()
  }

  private withPending(row: TableRecord): TableRecord {
    const cells = this.pending.get(row.id)
    return cells ? merged(row, cells) : row
  }

  private trim() {
    if (this.blocks.size <= MAX_BLOCKS) return
    const middle = (this.shown[0] + this.shown[1]) / 2 / BLOCK
    const farthest = [...this.blocks.keys()].sort(
      (a, b) => Math.abs(b - middle) - Math.abs(a - middle),
    )
    for (const block of farthest.slice(0, this.blocks.size - MAX_BLOCKS)) this.blocks.delete(block)
  }

  private async loadSums() {
    const { round, moves, query } = this
    const { filter, also, search, measures } = query
    try {
      const { total }: RecordSummary = await this.api.summary({
        tableId: this.tableId,
        filter,
        also,
        search: search || undefined,
        today: localToday(),
        measures: measures.map((field) => ({ field, fn: 'sum' as const })),
      })
      if (round !== this.round || moves !== this.moves || this.closed) return
      const sums = Object.fromEntries(
        measures.map((id, index) => [id, total.values[index] ?? null]),
      )
      this.store.setState({ count: total.count, sums })
      this.pump()
    } catch (error) {
      if (round === this.round && !this.closed) this.report(error)
    }
  }

  /**
   * Dời một dòng ra khỏi danh sách này hoặc vào đây ngay trên máy, ví dụ kéo thẻ Kanban. Từ lúc này
   * tới khi gọi hàm trả về thì không tải lại, để dữ liệu cũ không kéo thẻ về chỗ trước.
   */
  move(row: TableRecord, way: 'in' | 'out'): () => void {
    this.shift(row, way)
    this.holds += 1
    let done = false
    return () => {
      if (done) return
      done = true
      this.holds -= 1
      this.refresh()
    }
  }

  /** Thêm hoặc bớt một dòng đang giữ, số đếm và tổng đổi theo trong cùng một nhịp. */
  shift(row: TableRecord, way: 'in' | 'out') {
    this.moves += 1
    const { count } = this.store.getState()
    if (count === null) return
    if (way === 'out') {
      if (!takeOut(this.blocks, row.id)) return
    } else if (this.find(row.id)) return
    else putIn(this.blocks, row, this.query.sorts, count)
    const step = way === 'in' ? 1 : -1
    this.store.setState(({ version, sums }) => ({
      version: version + 1,
      count: count + step,
      sums: Object.fromEntries(
        Object.entries(sums).map(([id, sum]) => [
          id,
          (sum ?? 0) + step * Number(row.fields[id] ?? 0),
        ]),
      ),
    }))
  }

  /** Có người vừa đổi dữ liệu: tải lại chỗ đang xem, chỗ khác thì quên đi. */
  refresh() {
    if (this.holds > 0) return
    this.timers.rows ??= setTimeout(() => {
      this.timers.rows = undefined
      // Vừa có thẻ được dời: dời xong sẽ tự tải lại.
      if (this.holds > 0) return
      const [from, to] = this.shown
      for (const block of this.blocks.keys()) {
        const visible = (block + 1) * BLOCK > from && block * BLOCK <= to
        if (visible) this.stale.add(block)
        else this.blocks.delete(block)
      }
      this.pump()
    }, 250)
    const wait = (this.store.getState().count ?? 0) > BIG ? 2_500 : 300
    this.timers.sums ??= setTimeout(() => {
      this.timers.sums = undefined
      if (this.holds === 0) void this.loadSums()
    }, wait)
  }

  private replace(rows: readonly TableRecord[]) {
    const byId = new Map(rows.map((row) => [row.id, row]))
    for (const [key, block] of this.blocks) {
      if (block.some(({ id }) => byId.has(id))) {
        this.blocks.set(
          key,
          block.map((row) => byId.get(row.id) ?? row),
        )
      }
    }
    this.store.setState(({ version }) => ({ version: version + 1 }))
  }

  /** Các lần ghi đi lần lượt, để lần sau không tới trước lần trước. */
  private send<T>(task: () => Promise<T>): Promise<T> {
    this.store.setState(({ saving }) => ({ saving: saving + 1 }))
    const run = this.tail.then(task).finally(() => {
      this.store.setState(({ saving }) => ({ saving: saving - 1 }))
    })
    this.tail = run.catch(() => {})
    return run
  }

  private remember(undo: () => Promise<void>) {
    this.undos = [...this.undos.slice(-49), undo]
    this.store.setState({ canUndo: true })
  }

  undo = async () => {
    const last = this.undos.pop()
    this.store.setState({ canUndo: this.undos.length > 0 })
    if (!last) return
    try {
      await last()
    } catch (error) {
      this.report(error)
    }
  }

  /** Sửa vài ô của một dòng. Trả về `false` khi máy chủ không nhận. */
  async edit(row: TableRecord, cells: Cells, undoable = true): Promise<boolean> {
    const before = Object.fromEntries(
      Object.keys(cells).map((key) => [key, row.fields[key] ?? null]),
    )
    this.pending.set(row.id, { ...this.pending.get(row.id), ...cells })
    this.replace([merged(this.find(row.id) ?? row, cells)])
    try {
      const { items } = await this.send(() =>
        this.api.updateRecords(this.tableId, [{ id: row.id, fields: inputs(cells) }]),
      )
      this.settle(row.id, cells)
      this.replace(items.map((item) => this.withPending(item)))
    } catch (error) {
      this.settle(row.id, cells)
      const current = this.find(row.id)
      if (current) this.replace([merged(current, before)])
      this.report(error)
      return false
    }
    if (undoable) {
      this.remember(async () => {
        await this.edit(this.find(row.id) ?? row, before, false)
      })
    }
    this.refresh()
    return true
  }

  private settle(id: string, cells: Cells) {
    const left = Object.entries(this.pending.get(id) ?? {}).filter(
      ([key, value]) => cells[key] !== value,
    )
    if (left.length > 0) this.pending.set(id, Object.fromEntries(left))
    else this.pending.delete(id)
  }

  /** Đọc các dòng trong một khoảng, kể cả phần chưa tải về máy. */
  async read(from: number, to: number): Promise<TableRecord[]> {
    const rows: TableRecord[] = []
    for (let index = from; index <= to; ) {
      const known = this.rowAt(index)
      if (known) {
        rows.push(known)
        index += 1
        continue
      }
      const { items } = await this.page(index, Math.min(200, to - index + 1))
      if (items.length === 0) break
      rows.push(...items)
      index += items.length
    }
    return rows
  }

  /** Ghi chữ dán vào. Máy chủ hiểu chữ thường ngày nên không cần đổi trước ở đây. */
  async paste(
    edits: readonly RecordWrite[],
    added: readonly RecordWrite['fields'][],
    old: readonly TableRecord[],
  ) {
    const updated: string[] = []
    const created: string[] = []
    try {
      for (let i = 0; i < edits.length; i += WRITE_BATCH) {
        const part = edits.slice(i, i + WRITE_BATCH)
        const { items } = await this.send(() => this.api.updateRecords(this.tableId, [...part]))
        updated.push(...items.map(({ id }) => id))
        this.replace(items)
      }
      created.push(...(await this.create(added)))
    } finally {
      if (updated.length + created.length > 0) {
        const before = old.filter(({ id }) => updated.includes(id))
        const keys = Object.keys(edits[0]?.fields ?? {})
        this.remember(async () => {
          await this.removeAll(created)
          for (let i = 0; i < before.length; i += WRITE_BATCH) {
            const records = before.slice(i, i + WRITE_BATCH).map((row) => ({
              id: row.id,
              fields: Object.fromEntries(keys.map((key) => [key, toInput(row.fields[key])])),
            }))
            await this.send(() => this.api.updateRecords(this.tableId, records))
          }
          this.refresh()
        })
      }
      this.refresh()
    }
    return updated.length + created.length
  }

  private async create(records: readonly RecordWrite['fields'][]): Promise<string[]> {
    const ids: string[] = []
    for (let i = 0; i < records.length; i += WRITE_BATCH) {
      const part = records.slice(i, i + WRITE_BATCH)
      const { items } = await this.send(() => this.api.createRecords(this.tableId, [...part]))
      ids.push(...items.map(({ id }) => id))
      if (this.isPlain) this.append(items)
    }
    return ids
  }

  private append(items: readonly TableRecord[]) {
    const { count } = this.store.getState()
    if (count === null) return
    items.forEach((row, offset) => {
      const index = count + offset
      const block = this.blocks.get(Math.floor(index / BLOCK)) ?? []
      if (block.length !== index % BLOCK) return
      this.blocks.set(Math.floor(index / BLOCK), [...block, row])
    })
    this.store.setState(({ version }) => ({ count: count + items.length, version: version + 1 }))
  }

  /** Thêm một dòng và trả về mã của nó. */
  async add(fields: Record<string, CellInput> = {}): Promise<string | undefined> {
    try {
      const [id] = await this.create([fields])
      if (id) this.remember(() => this.removeAll([id]))
      this.refresh()
      return id
    } catch (error) {
      this.report(error)
      return undefined
    }
  }

  private async removeAll(ids: readonly string[]) {
    for (let i = 0; i < ids.length; i += WRITE_BATCH) {
      const part = ids.slice(i, i + WRITE_BATCH)
      await this.send(() => this.api.deleteRecords(this.tableId, [...part]))
    }
    this.refresh()
  }

  async remove(ids: readonly string[]): Promise<boolean> {
    try {
      await this.removeAll(ids)
    } catch (error) {
      this.report(error)
      return false
    }
    this.remember(async () => {
      for (let i = 0; i < ids.length; i += WRITE_BATCH) {
        const part = ids.slice(i, i + WRITE_BATCH)
        await this.send(() => this.api.restoreRecords(this.tableId, [...part]))
      }
      this.refresh()
    })
    return true
  }
}

const merged = (row: TableRecord, cells: Cells): TableRecord => {
  const fields = { ...row.fields, ...cells }
  for (const [key, value] of Object.entries(fields)) if (value === null) delete fields[key]
  return { ...row, fields }
}

const inputs = (cells: Cells) =>
  Object.fromEntries(Object.entries(cells).map(([key, value]) => [key, toInput(value)]))
