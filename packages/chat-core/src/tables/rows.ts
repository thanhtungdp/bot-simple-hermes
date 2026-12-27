import type { CellInput, RecordSummary, TableRecord } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import type { DataApi, RecordWrite } from './api'
import { reuse } from './reuse'
import { BLOCK, batches, keepNear, putIn, swapIn, takeOut } from './row-blocks'
import { RowMemory } from './row-memory'
import {
  type Cells,
  inputs,
  merged,
  type RowsQuery,
  type RowsState,
  stepped,
  WHOLE,
} from './row-types'
import { UndoSteps } from './row-undo'
import { PendingCells, RowWrites } from './row-writes'
import type { RowShelf } from './shelf'
import { localToday, toInput } from './values'

const AT_ONCE = 3
/** Bảng lớn thì tổng đếm được dùng chung trong vài giây, nên hỏi lại sớm cũng chỉ ra số cũ. */
const BIG = 50_000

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
  private query = WHOLE
  private blocks = new Map<number, TableRecord[]>()
  private readonly memory: RowMemory
  private stale = new Set<number>()
  private loading = new Set<number>()
  /** Đổi bộ lọc là sang lượt mới, kết quả của lượt cũ về trễ thì bỏ. */
  private round = 0
  private shown: [number, number] = [0, 0]
  /** Đang có thẻ được dời đi. `moves` tăng mỗi lần dời, để bỏ các câu trả lời hỏi từ trước đó. */
  private holds = 0
  private moves = 0
  private readonly pending = new PendingCells()
  /** Có người vừa đổi dữ liệu trong lúc đang ghi: ghi xong mới tải lại, một lần cho tất cả. */
  private owed = false
  /** Cuộn tới đâu thì tải sẵn khối kế tiếp. Người khác vừa sửa thì chỉ tải lại chỗ đang xem. */
  private ahead = true
  private shape: string | undefined
  private readonly writes = new RowWrites({
    onSaving: (step) => {
      this.store.setState(({ saving }) => ({ saving: saving + step }))
      if (this.store.getState().saving > 0 || !this.owed) return
      this.owed = false
      if (!this.closed) this.refresh()
    },
    write: (id, cells, before) => this.write(id, cells, before),
  })
  private timers: {
    rows?: ReturnType<typeof setTimeout>
    sums?: ReturnType<typeof setTimeout>
  } = {}
  private closed = false
  private readonly undos: UndoSteps

  constructor(
    readonly tableId: string,
    private readonly api: DataApi,
    private readonly report: (error: unknown) => void,
    /** Nơi cất phần đầu danh sách xuống máy. Không có thì chỉ nhớ trong lúc app đang chạy. */
    shelf?: RowShelf,
  ) {
    this.memory = new RowMemory(shelf)
    this.undos = new UndoSteps((canUndo) => this.store.setState({ canUndo }), report)
  }

  open(query: RowsQuery, estimate?: number) {
    this.keep()
    this.closed = false
    this.query = query
    const kept = this.memory.recall(this.key)
    this.round += 1
    this.blocks.clear()
    this.stale.clear()
    this.loading.clear()
    this.shown = [0, BLOCK - 1]
    this.ahead = true
    this.owed = false
    if (kept) this.putHead(kept.head)
    this.store.setState(({ version }) => ({
      count: kept?.count ?? (this.isPlain && estimate !== undefined ? estimate : null),
      sums: kept?.sums ?? {},
      version: version + 1,
      round: this.round,
      failed: false,
    }))
    void this.loadSums()
    this.pump()
    if (!kept) void this.takeDown()
  }

  private get key() {
    const { filter, also, sorts, search } = this.query
    return JSON.stringify([filter, also ?? [], sorts, search])
  }

  /** Dòng cũ hiện trước cho khỏi trống, bản mới về thì thay vào. */
  private putHead(rows: readonly TableRecord[]) {
    if (rows.length === 0) return
    this.blocks.set(
      0,
      rows.map((row) => this.pending.on(row)),
    )
    if (!this.loading.has(0)) this.stale.add(0)
  }

  private keep() {
    const head = this.blocks.get(0)
    const { count, sums } = this.store.getState()
    if (head && count !== null) this.memory.keep(this.key, { head, count, sums })
  }

  /** Lấy bản cất trên máy. Máy chủ trả lời trước thì thôi. */
  private async takeDown() {
    const { round, key } = this
    const found = await this.memory.takeDown(key)
    if (!found || round !== this.round || this.closed || this.blocks.has(0)) return
    this.putHead(found.rows)
    this.store.setState(({ version, count }) => ({
      version: version + 1,
      count: count ?? found.count,
    }))
  }

  /** Chữ tìm thì gõ mỗi lần một khác, cất lại chỉ tốn chỗ. */
  private saveLater() {
    if (this.query.search) return
    this.memory.saveLater(this.key, () => {
      const { count } = this.store.getState()
      return { rows: this.blocks.get(0) ?? [], count: count ?? 0 }
    })
  }

  close() {
    this.keep()
    this.closed = true
    // Bảng đã đóng chỉ giữ phần đầu, để mở nhiều bảng lớn cũng không tốn bộ nhớ.
    for (const block of this.blocks.keys()) if (block > 0) this.blocks.delete(block)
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
    this.ahead = true
    this.pump()
  }

  /** Đổi kiểu cột làm giá trị đang giữ trên máy không còn đúng. */
  fit(shape: string) {
    const changed = this.shape !== undefined && this.shape !== shape
    this.shape = shape
    if (changed) this.refresh()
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
    const next = last + 1
    if (!this.ahead || this.loading.size > 0 || next * BLOCK >= (count ?? 0)) return
    if (!this.blocks.has(next)) void this.load(next)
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
      const fresh = items.map((row) => this.pending.on(row))
      const before = this.blocks.get(block)
      const rows = reuse(before, fresh)
      this.blocks.set(block, rows)
      keepNear(this.blocks, (this.shown[0] + this.shown[1]) / 2 / BLOCK)
      // Khối cuối cho biết luôn số dòng, không đợi lần đếm riêng để danh sách khỏi thiếu hay thừa.
      const isLast = items.length < BLOCK && (items.length > 0 || block === 0)
      this.store.setState(({ version, count }) => ({
        version: version + 1,
        failed: false,
        count: isLast ? block * BLOCK + items.length : count,
      }))
      if (block === 0) this.saveLater()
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
      sums: stepped(sums, row, step),
    }))
  }

  /** Có người vừa đổi dữ liệu: tải lại chỗ đang xem, chỗ khác thì quên đi. */
  refresh() {
    if (this.holds > 0) return
    this.timers.rows ??= setTimeout(() => {
      this.timers.rows = undefined
      // Vừa có thẻ được dời: dời xong sẽ tự tải lại.
      if (this.holds > 0) return
      if (this.store.getState().saving > 0) {
        this.owed = true
        return
      }
      this.ahead = false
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
      if (this.store.getState().saving > 0) this.owed = true
      else if (this.holds === 0) void this.loadSums()
    }, wait)
  }

  private replace(rows: readonly TableRecord[]) {
    swapIn(this.blocks, rows)
    this.store.setState(({ version }) => ({ version: version + 1 }))
  }

  undo = () => this.undos.undo()

  /** Sửa vài ô của một dòng. Trả về `false` khi máy chủ không nhận. */
  async edit(row: TableRecord, cells: Cells, undoable = true): Promise<boolean> {
    const before = Object.fromEntries(
      Object.keys(cells).map((key) => [key, row.fields[key] ?? null]),
    )
    this.pending.add(row.id, cells)
    this.replace([merged(this.find(row.id) ?? row, cells)])
    if (!(await this.writes.edit(row, cells, before))) return false
    if (undoable) {
      this.undos.add(async () => {
        await this.edit(this.find(row.id) ?? row, before, false)
      })
    }
    return true
  }

  private async write(id: string, cells: Cells, before: Cells): Promise<boolean> {
    try {
      const { items } = await this.api.updateRecords(this.tableId, [{ id, fields: inputs(cells) }])
      this.pending.settle(id, cells)
      this.replace(items.map((item) => this.pending.on(item)))
      return true
    } catch (error) {
      this.pending.settle(id, cells)
      const current = this.find(id)
      if (current) this.replace([this.pending.on(merged(current, before))])
      this.report(error)
      return false
    } finally {
      this.refresh()
    }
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
      for (const part of batches(edits)) {
        const { items } = await this.writes.send(() =>
          this.api.updateRecords(this.tableId, [...part]),
        )
        updated.push(...items.map(({ id }) => id))
        this.replace(items)
      }
      created.push(...(await this.create(added)))
    } finally {
      if (updated.length + created.length > 0) {
        const before = old.filter(({ id }) => updated.includes(id))
        const keys = Object.keys(edits[0]?.fields ?? {})
        this.undos.add(async () => {
          await this.removeAll(created)
          for (const part of batches(before)) {
            const records = part.map((row) => ({
              id: row.id,
              fields: Object.fromEntries(keys.map((key) => [key, toInput(row.fields[key])])),
            }))
            await this.writes.send(() => this.api.updateRecords(this.tableId, records))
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
    for (const part of batches(records)) {
      const { items } = await this.writes.send(() =>
        this.api.createRecords(this.tableId, [...part]),
      )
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
      if (id) this.undos.add(() => this.removeAll([id]))
      this.refresh()
      return id
    } catch (error) {
      this.report(error)
      return undefined
    }
  }

  private async removeAll(ids: readonly string[]) {
    for (const part of batches(ids)) {
      await this.writes.send(() => this.api.deleteRecords(this.tableId, [...part]))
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
    this.undos.add(async () => {
      for (const part of batches(ids)) {
        await this.writes.send(() => this.api.restoreRecords(this.tableId, [...part]))
      }
      this.refresh()
    })
    return true
  }
}
