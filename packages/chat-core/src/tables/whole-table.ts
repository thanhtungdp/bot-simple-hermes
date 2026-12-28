import type { TableRecord, WholePage } from '@simple/contracts'
import type { DataApi } from './api'
import { type Asker, askLocally, type Question } from './local-query'
import { reuse } from './reuse'
import { localToday } from './values'
import type { WholeShelf } from './whole-shelf'

/** Màn hình hiện xong phần đang xem rồi mới tải cả bảng. */
const START_MS = 400
/** Nhiều người sửa liền nhau thì hỏi một lần. */
const TOGETHER_MS = 60
const SAVE_MS = 1_500
/** Lâu không hỏi thì hỏi lại một lần khi mở, phòng khi có tin báo bị lỡ. */
const TRUSTED_MS = 5 * 60_000
/** Bảng quá lớn thì lâu lâu mới xem lại nó đã nhỏ đi chưa. */
const REFUSED_MS = 10 * 60_000
const MAX_ANSWERS = 20

export interface WholeOptions {
  /** Bảng nhiều nhất chừng này dòng thì giữ trọn. */
  most: number
  viewer: string | null
  compare?: Asker['compare']
}
interface Host {
  api: Pick<DataApi, 'whole'>
  options: WholeOptions
  shelf: WholeShelf
  /** `undefined` là chưa biết khung bảng, hoặc bảng không được giữ trên máy. */
  asker: () => Asker | undefined
  /** Lấy khung của các bảng này nếu chưa có, để tìm được theo tên dòng liên kết. */
  need: (tableIds: readonly string[]) => Promise<void>
}

const shapeIn = (mark: string) => mark.split('.')[0]

/**
 * Bản đầy đủ của một bảng nhỏ. Có nó thì lọc, tìm, sắp xếp và cuộn đều không phải chờ mạng. Mỗi khi
 * máy chủ báo có thay đổi thì chỉ lấy đúng các dòng đã đổi.
 */
export class WholeTable {
  private rows = new Map<string, TableRecord>()
  private sorted: readonly TableRecord[] | undefined
  private readonly answers = new Map<string, readonly TableRecord[]>()
  private readonly listeners = new Set<() => void>()
  private mark: string | undefined
  private watch: string[] = []
  private ready = false
  private refusedAt = 0
  /** Tăng mỗi lần biết là có thay đổi. Lần hỏi nào bắt đầu sau đó mới tính là đã theo kịp. */
  private wanted = 1
  private seen = 0
  private syncedAt = 0
  private syncedDay = ''
  private life = 0
  private running: Promise<void> | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private saving: ReturnType<typeof setTimeout> | undefined

  constructor(
    readonly tableId: string,
    private readonly host: Host,
  ) {}

  get isReady() {
    return this.ready
  }
  get fields() {
    return this.host.asker()?.table.fields
  }
  get isUsed() {
    return this.listeners.size > 0
  }

  /** Đang có màn hình xem bảng này. `onChange` được gọi khi câu trả lời có thể đã khác. */
  use(onChange: () => void): () => void {
    this.listeners.add(onChange)
    const old = Date.now() - this.syncedAt > TRUSTED_MS || this.syncedDay !== localToday()
    if (old) this.wanted += 1
    this.later(this.ready ? 0 : START_MS)
    return () => {
      this.listeners.delete(onChange)
      if (this.isUsed) return
      clearTimeout(this.timer)
      this.timer = undefined
    }
  }

  depends = (tableId: string) => tableId === this.tableId || this.watch.includes(tableId)

  /** Dòng của bảng này hoặc bảng nó tính theo vừa đổi. Không ai xem thì để tới lúc mở. */
  touch() {
    this.wanted += 1
    if (this.isUsed) this.later(this.ready ? TOGETHER_MS : START_MS)
  }

  private later(wait: number) {
    if (this.seen === this.wanted || Date.now() - this.refusedAt < REFUSED_MS) return
    this.timer ??= setTimeout(() => {
      this.timer = undefined
      void this.sync()
    }, wait)
  }

  /** Quên hết, ví dụ khi cột đổi. Lần xem sau tải lại từ đầu. */
  reset() {
    this.life += 1
    this.ready = false
    this.mark = undefined
    this.refusedAt = 0
    this.wanted += 1
    this.replaceAll(new Map())
    clearTimeout(this.saving)
    this.saving = undefined
    this.host.shelf.drop()
    if (this.isUsed) this.later(START_MS)
  }

  /** Lâu không ai xem: bỏ khỏi bộ nhớ, bản cất trên máy vẫn còn. */
  rest() {
    this.life += 1
    this.ready = false
    this.mark = undefined
    this.wanted += 1
    this.replaceAll(new Map())
  }

  private replaceAll(rows: Map<string, TableRecord>) {
    this.rows = rows
    this.changed()
  }
  private changed() {
    this.sorted = undefined
    this.answers.clear()
  }

  /** `undefined` là câu này phải hỏi máy chủ. */
  ask(question: Question): readonly TableRecord[] | undefined {
    if (!this.ready) return undefined
    const key = JSON.stringify(question)
    const known = this.answers.get(key)
    if (known) return known
    const asker = this.host.asker()
    if (!asker) return undefined
    this.sorted ??= [...this.rows.values()].sort((a, b) => a.seq - b.seq)
    const answer = askLocally(this.sorted, question, asker)
    const [oldest] = this.answers.keys()
    if (this.answers.size >= MAX_ANSWERS && oldest !== undefined) this.answers.delete(oldest)
    if (answer) this.answers.set(key, answer)
    return answer
  }

  /** Máy chủ vừa trả về bản mới của các dòng này sau khi ghi. */
  put(items: readonly TableRecord[]) {
    if (this.ready) this.merge(items, [])
  }
  drop(ids: readonly string[]) {
    if (this.ready) this.merge([], ids)
  }

  private merge(items: readonly TableRecord[], gone: readonly string[]): boolean {
    const touched = new Set<TableRecord>()
    for (const item of items) {
      const known = this.rows.get(item.id)
      // Câu trả lời đi chậm có thể cũ hơn bản vừa ghi.
      if (known && known.updatedAt > item.updatedAt) continue
      const next = reuse(known, item)
      if (next === known) continue
      this.rows.set(item.id, next)
      touched.add(next)
    }
    for (const id of gone) {
      const known = this.rows.get(id)
      if (!known) continue
      this.rows.delete(id)
      touched.add(known)
    }
    if (touched.size === 0) return false
    for (const { seq } of touched) this.host.shelf.mark(seq)
    this.changed()
    return true
  }

  /** Lấy phần đã đổi. Gọi nhiều lần cùng lúc thì dùng chung một lượt. */
  sync(): Promise<void> {
    this.running ??= this.run()
      .catch(() => {
        // Mất mạng thì bản đang có vẫn dùng được, nối lại hoặc mở lại sẽ hỏi tiếp.
      })
      .finally(() => {
        this.running = undefined
        if (this.isUsed && this.ready) this.later(TOGETHER_MS)
      })
    return this.running
  }

  private async run() {
    if (!this.host.asker()) return
    if (!this.mark) await this.takeDown()
    const { life, wanted } = this
    const day = localToday()
    const first = await this.page({ since: this.mark })
    if (life !== this.life) return
    if (first.kind === 'no') {
      this.refusedAt = Date.now()
      const had = this.ready
      this.ready = false
      this.mark = undefined
      this.replaceAll(new Map())
      this.host.shelf.drop()
      if (had) this.tell()
      return
    }
    let differs = first.kind === 'changes' && this.merge(first.items, first.gone)
    if (first.kind === 'part') {
      const rows = await this.others(first, life)
      if (!rows) return
      this.replaceAll(rows)
      this.host.shelf.markAll()
      differs = true
    }
    this.mark = first.mark
    this.watch = first.watch
    await this.host.need(first.watch)
    if (life !== this.life) return
    this.seen = wanted
    this.syncedAt = Date.now()
    this.syncedDay = day
    this.ready = true
    this.saveLater()
    if (differs) this.tell()
  }

  private page(more: { since?: string | undefined; after?: number }) {
    return this.host.api.whole(this.tableId, { most: this.host.options.most, ...more })
  }

  /** Các trang còn lại của cả bảng. Cột hay quyền đổi giữa chừng thì bỏ, lần sau tải lại. */
  private async others(first: WholePage, life: number) {
    const rows = new Map<string, TableRecord>()
    let page = first
    for (;;) {
      for (const item of page.items) rows.set(item.id, reuse(this.rows.get(item.id), item))
      if (page.next === null) return rows
      page = await this.page({ after: page.next })
      if (life !== this.life || shapeIn(page.mark) !== shapeIn(first.mark)) return undefined
    }
  }

  /** Bản đã cất trên máy hiện trước, rồi mới hỏi phần đã đổi từ đó. */
  private async takeDown() {
    const { life } = this
    const found = await this.host.shelf.load()
    if (!found || life !== this.life) return
    this.replaceAll(new Map(found.rows.map((row) => [row.id, row])))
    this.mark = found.mark
    this.watch = found.watch
    this.ready = true
    this.tell()
  }

  private saveLater() {
    this.saving ??= setTimeout(() => {
      this.saving = undefined
      const { mark, watch } = this
      if (mark) void this.host.shelf.save(this.rows.values(), { mark, watch })
    }, SAVE_MS)
  }

  private tell() {
    for (const listener of this.listeners) listener()
  }
}
