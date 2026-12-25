import { createStore } from 'zustand/vanilla'

interface Loaded<T> {
  /** Trống là chưa tải xong lần đầu. */
  items: T[] | undefined
  error: unknown
  /** Còn mục cũ hơn để tải tiếp. */
  hasMore: boolean
}

interface Pager<T> {
  fetchPage: (before: string | undefined) => Promise<{ items: T[] }>
  /** Mã tăng dần theo thời gian. Vài mục đi liền nhau có thể chung một mã. */
  cursorOf: (item: T) => string
  /** Số mã khác nhau trong một trang đầy. */
  limit: number
}

/** Danh sách dài, mới nhất trước, tải dần từng trang khi cuộn tới. */
export class PagedList<T> {
  readonly store = createStore<Loaded<T>>(() => ({ items: undefined, error: null, hasMore: false }))
  private loading = false
  /** Có tin mới trong lúc đang tải, nên tải xong phải xem lại. */
  private stale = false
  private readonly pager: Pager<T>

  constructor(pager: Pager<T>) {
    this.pager = pager
  }

  /** Tải trang kế tiếp. Gọi nhiều lần liền nhau khi cuộn nhanh cũng chỉ tải một lần. */
  more = () => {
    const { items, hasMore } = this.store.getState()
    const last = items?.at(-1)
    if (!hasMore || !last) return Promise.resolve()
    return this.load(this.pager.cursorOf(last), (page) => ({
      items: [...(items ?? []), ...page],
      hasMore: this.isFull(page),
    }))
  }

  /**
   * Có tin mới thì chỉ ghép thêm phần đầu, phần đã cuộn tới vẫn giữ nguyên chỗ. Mới hơn cả một trang
   * thì ở giữa bị hở, nên lấy lại từ đầu.
   */
  refresh = (): Promise<void> => {
    if (this.loading) {
      this.stale = true
      return Promise.resolve()
    }
    return this.load(undefined, (page) => {
      const { items: known = [], hasMore } = this.store.getState()
      const oldest = page.at(-1)
      const newest = known[0]
      const full = this.isFull(page)
      if (!full || !oldest || !newest) return { items: page, hasMore: full }
      const { cursorOf } = this.pager
      if (cursorOf(newest) < cursorOf(oldest)) return { items: page, hasMore: full }
      const older = known.filter((item) => cursorOf(item) < cursorOf(oldest))
      return { items: [...page, ...older], hasMore: older.length > 0 ? hasMore : full }
    })
  }

  private isFull = (page: T[]) => new Set(page.map(this.pager.cursorOf)).size >= this.pager.limit

  private async load(
    before: string | undefined,
    merge: (page: T[]) => Pick<Loaded<T>, 'items' | 'hasMore'>,
  ) {
    if (this.loading) return
    this.loading = true
    try {
      const page = await this.pager.fetchPage(before)
      this.store.setState({ ...merge(page.items), error: null })
    } catch (error) {
      this.store.setState({ error })
    } finally {
      this.loading = false
      if (this.stale) {
        this.stale = false
        void this.refresh()
      }
    }
  }
}
