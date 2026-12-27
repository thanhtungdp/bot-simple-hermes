import { foldText, type LinkedRecord, type Table } from '@simple/contracts'
import { MAX_LINKS } from '@simple/contracts/table-values'
import { createStore } from 'zustand/vanilla'
import { type DataApi, dataApi } from './api'
import type { DataStore } from './data-store'
import { localToday } from './values'

/** Trang đầu nhỏ để hiện ngay, các trang sau lớn hơn để cuộn không phải chờ. */
const FIRST = 60
const PAGE = 200
/** Dừng gõ chừng này mới hỏi máy chủ. Trong lúc đó đã có kết quả tìm trên máy. */
const PAUSE = 120

interface Known {
  items: LinkedRecord[]
  next: string | null
}
export interface PickState {
  /** `undefined` là chưa có gì để hiện. */
  items: LinkedRecord[] | undefined
  /** Còn trang sau. */
  more: boolean
  searching: boolean
}

const matches = (words: readonly string[], { title }: LinkedRecord) => {
  const name = foldText(title ?? '')
  return words.every((word) => name.includes(word))
}

/** Trang mới nhất thay phần đầu, phần đã cuộn tới phía sau thì giữ nếu vẫn nối tiếp nhau. */
const joined = (known: Known | undefined, fresh: Known): Known => {
  const same = known && fresh.items.every(({ id }, index) => known.items[index]?.id === id)
  if (!same || known.items.length <= fresh.items.length) return fresh
  return { ...known, items: [...fresh.items, ...known.items.slice(fresh.items.length)] }
}

/** Các dòng ở bảng kia để chọn vào ô liên kết. Mở lần sau là thấy ngay, máy chủ bổ sung phía sau. */
export class LinkSearch {
  readonly store = createStore<PickState>(() => ({
    items: undefined,
    more: false,
    searching: false,
  }))
  private text = ''
  private next: string | null = null
  /** Đổi chữ tìm hay đóng lại là sang lượt mới, câu trả lời cũ về trễ thì bỏ. */
  private turn = 0
  private loading = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private unuse: (() => void) | undefined

  constructor(
    private readonly tableId: string,
    private readonly data: DataStore,
    private readonly known: Map<string, Known>,
    private readonly api: Pick<DataApi, 'query'> = dataApi,
  ) {}

  open() {
    this.unuse ??= this.data.wholes.of(this.tableId)?.use(() => {})
    this.search('')
  }

  close() {
    this.unuse?.()
    this.unuse = undefined
    this.turn += 1
    clearTimeout(this.timer)
  }

  search = (text: string) => {
    this.turn += 1
    this.text = text
    this.loading = false
    clearTimeout(this.timer)
    const known = this.known.get(this.tableId)
    if (!text) {
      this.show(known)
      void this.load()
      return
    }
    const words = text.split(/\s+/).map(foldText)
    const near = known?.items.filter((item) => matches(words, item)) ?? []
    // Chưa thấy trên máy thì chưa chắc là không có, nên chờ máy chủ rồi mới báo.
    this.next = null
    this.store.setState({ items: near.length > 0 ? near : undefined, more: false, searching: true })
    this.timer = setTimeout(() => void this.load(), PAUSE)
  }

  private show(found: Known | undefined) {
    this.next = found?.next ?? null
    this.store.setState({
      items: found?.items,
      more: this.next !== null,
      searching: this.text !== '',
    })
  }

  private async primary() {
    const { tables } = this.data.store.getState()
    if (!tables[this.tableId]) await this.data.refreshTable(this.tableId)
    return this.data.store.getState().tables[this.tableId]?.fields[0]?.id
  }

  private async page(limit: number, cursor?: string): Promise<Known> {
    const primary = await this.primary()
    if (!primary) return { items: [], next: null }
    const { items, nextCursor } =
      this.nearby(limit, cursor) ??
      (await this.api.query({
        tableId: this.tableId,
        search: this.text || undefined,
        limit,
        cursor,
        fields: [primary],
        format: 'ids',
      }))
    return {
      items: items.map(({ id, fields }) => ({ id, title: String(fields[primary] ?? '') })),
      next: nextCursor,
    }
  }

  /** Bảng kia đang được giữ trọn trên máy thì khỏi hỏi. Con trỏ viết cùng dạng với máy chủ. */
  private nearby(limit: number, cursor?: string) {
    if (cursor && !cursor.startsWith('s')) return undefined
    const question = { search: this.text || undefined, today: localToday() }
    const found = this.data.wholes.of(this.tableId)?.ask(question)
    if (!found) return undefined
    const after = Number(cursor?.slice(1) ?? 0)
    const left = after ? found.filter(({ seq }) => seq > after) : found
    const items = left.slice(0, limit)
    return { items, nextCursor: left.length > limit ? `s${items.at(-1)?.seq}` : null }
  }

  private async load() {
    const { turn, text } = this
    try {
      const fresh = await this.page(FIRST)
      if (turn !== this.turn) return
      const found = text ? fresh : joined(this.known.get(this.tableId), fresh)
      if (!text) this.known.set(this.tableId, found)
      this.show(found)
    } catch {
      if (turn === this.turn && !this.store.getState().items) this.show({ items: [], next: null })
    }
  }

  /** Cuộn gần hết danh sách. */
  more = async () => {
    const { turn, next, text } = this
    if (this.loading || next === null) return
    this.loading = true
    try {
      const { items, next: after } = await this.page(PAGE, next)
      if (turn !== this.turn) return
      const before = this.store.getState().items ?? []
      const seen = new Set(before.map(({ id }) => id))
      const found = { items: [...before, ...items.filter(({ id }) => !seen.has(id))], next: after }
      if (!text) this.known.set(this.tableId, found)
      this.show(found)
    } catch {
      // Mất mạng thì phần đã có vẫn dùng được, cuộn tiếp sẽ tải lại.
    } finally {
      if (turn === this.turn) this.loading = false
    }
  }

  /** Mọi dòng khớp chữ đang tìm, để chọn tất cả. Dừng khi đã quá số dòng một ô nối được. */
  async all(): Promise<LinkedRecord[]> {
    const { turn, text } = this
    const items: LinkedRecord[] = []
    let next: string | undefined
    do {
      const page = await this.page(PAGE, next)
      items.push(...page.items)
      next = page.next ?? undefined
    } while (next && items.length <= MAX_LINKS)
    if (!next && turn === this.turn) {
      if (!text) this.known.set(this.tableId, { items, next: null })
      this.show({ items, next: null })
    }
    return items
  }
}

const all = new WeakMap<DataStore, Map<string, Known>>()
const knownOf = (data: DataStore) => {
  const known = all.get(data) ?? new Map<string, Known>()
  all.set(data, known)
  return known
}
export const linkSearchOf = (data: DataStore, tableId: string) =>
  new LinkSearch(tableId, data, knownOf(data))

/** Mã các bảng mà cột liên kết trỏ tới, cách nhau bằng dấu phẩy. */
export const linkTargets = ({ fields }: Pick<Table, 'fields'>) =>
  [...new Set(fields.flatMap(({ linkTableId }) => linkTableId ?? []))].join()

/** Lấy sẵn trang đầu của những bảng được liên kết, để ô chọn mở ra là có dòng. */
export function warmLinks(data: DataStore, tableIds: readonly string[]) {
  for (const tableId of tableIds) {
    if (!knownOf(data).has(tableId)) linkSearchOf(data, tableId).open()
  }
}

/** Đang chọn hết các dòng này thì bỏ chọn, chưa hết thì thêm phần còn thiếu. */
export function toggleAll(linked: readonly LinkedRecord[], found: readonly LinkedRecord[]) {
  const chosen = new Set(linked.map(({ id }) => id))
  const missing = found.filter(({ id }) => !chosen.has(id))
  if (missing.length > 0) return [...linked, ...missing]
  const removed = new Set(found.map(({ id }) => id))
  return linked.filter(({ id }) => !removed.has(id))
}

/**
 * Dòng đã chọn từ lúc mở nằm trên cùng, để bỏ chọn được mà không phải tìm. Bấm chọn thì không nhảy
 * chỗ. Dòng vừa chọn lúc tìm mà danh sách chưa cuộn tới thì cũng đưa lên trên cho dễ thấy.
 */
export function pickable(
  { items, searching }: Pick<PickState, 'items' | 'searching'>,
  first: readonly LinkedRecord[],
  linked: readonly LinkedRecord[],
): LinkedRecord[] | undefined {
  if (!items || searching) return items
  const known = new Set([...first, ...items].map(({ id }) => id))
  const top = [...linked.filter(({ id }) => !known.has(id)), ...first]
  const ids = new Set(top.map(({ id }) => id))
  return [...top, ...items.filter(({ id }) => !ids.has(id))]
}
