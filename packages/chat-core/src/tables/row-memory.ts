import type { TableRecord } from '@simple/contracts'
import type { RowsState } from './row-types'
import type { RowShelf, RowsSnapshot } from './shelf'

/** Số danh sách gần đây còn giữ phần đầu, để đổi cách xem rồi quay lại là thấy ngay. */
const MAX_KEPT = 12
const SAVE_MS = 800

interface Kept {
  head: TableRecord[]
  count: number
  sums: RowsState['sums']
  groups: RowsState['groups']
}

/** Phần đầu của những danh sách vừa xem ở một bảng: trong bộ nhớ, và trên máy nếu có `shelf`. */
export class RowMemory {
  private readonly kept = new Map<string, Kept>()
  /** Bản vừa cất hoặc vừa lấy lên, để không ghi lại y như cũ. */
  private saved: { key: string; body: string } | undefined
  private waiting: (() => void) | undefined
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly shelf?: RowShelf) {}

  recall = (key: string) => this.kept.get(key)

  /** Rời danh sách này: nhớ lại, và cất ngay phần đang chờ cất. */
  keep(key: string, kept: Kept) {
    this.waiting?.()
    this.kept.delete(key)
    this.kept.set(key, kept)
    const [oldest] = this.kept.keys()
    if (this.kept.size > MAX_KEPT && oldest !== undefined) this.kept.delete(oldest)
  }

  async takeDown(key: string): Promise<RowsSnapshot | undefined> {
    const found = await this.shelf?.load(key)
    if (found) this.saved = { key, body: JSON.stringify(found) }
    return found
  }

  /** Chờ một nhịp rồi mới ghi, để không chen vào lúc màn hình đang trượt. */
  saveLater(key: string, read: () => RowsSnapshot) {
    const { shelf } = this
    if (!shelf) return
    clearTimeout(this.timer)
    this.waiting = () => {
      clearTimeout(this.timer)
      this.waiting = undefined
      const snapshot = read()
      const body = JSON.stringify(snapshot)
      if (this.saved?.key === key && this.saved.body === body) return
      this.saved = { key, body }
      shelf.save(key, snapshot)
    }
    this.timer = setTimeout(this.waiting, SAVE_MS)
  }
}
