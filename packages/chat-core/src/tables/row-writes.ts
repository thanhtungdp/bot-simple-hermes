import type { TableRecord } from '@simple/contracts'
import { type Cells, merged } from './row-types'

/** Các ô đã sửa trên máy mà máy chủ chưa nhận, để dữ liệu vừa tải về không đè lên. */
export class PendingCells {
  private readonly cells = new Map<string, Cells>()

  add(id: string, cells: Cells) {
    this.cells.set(id, { ...this.cells.get(id), ...cells })
  }

  on(row: TableRecord): TableRecord {
    const cells = this.cells.get(row.id)
    return cells ? merged(row, cells) : row
  }

  /** Lần ghi này xong. Ô vừa được sửa thêm lần nữa thì vẫn chờ. */
  settle(id: string, cells: Cells) {
    const left = Object.entries(this.cells.get(id) ?? {}).filter(
      ([key, value]) => cells[key] !== value,
    )
    if (left.length > 0) this.cells.set(id, Object.fromEntries(left))
    else this.cells.delete(id)
  }
}

/** Các ô của một dòng đang chờ gửi. `before` là giá trị trước lần sửa đầu tiên. */
interface Batch {
  id: string
  cells: Cells
  before: Cells
  done: Promise<boolean>
}
interface Hooks {
  onSaving: (step: 1 | -1) => void
  /** Gửi đi và báo kết quả. Trả về `false` khi máy chủ không nhận. */
  write: (id: string, cells: Cells, before: Cells) => Promise<boolean>
}

/** Các lần ghi đi lần lượt, để lần sau không tới trước lần trước. */
export class RowWrites {
  private tail: Promise<unknown> = Promise.resolve()
  /** Lần sửa cuối cùng còn chưa gửi, còn thêm ô vào được. */
  private open: Batch | undefined

  constructor(private readonly hooks: Hooks) {}

  send<T>(task: () => Promise<T>): Promise<T> {
    this.open = undefined
    this.hooks.onSaving(1)
    const run = this.tail.then(task).finally(() => this.hooks.onSaving(-1))
    this.tail = run.catch(() => {})
    return run
  }

  /**
   * Bấm chọn liền mười dòng liên kết thì chỉ lần đầu và lần cuối được gửi, thay vì mười lần ghi mà
   * lần sau lại gồm cả lần trước.
   */
  edit({ id }: Pick<TableRecord, 'id'>, cells: Cells, before: Cells): Promise<boolean> {
    const { open } = this
    if (open?.id === id) {
      Object.assign(open.cells, cells)
      open.before = { ...before, ...open.before }
      return open.done
    }
    const batch: Batch = { id, cells: { ...cells }, before, done: Promise.resolve(true) }
    batch.done = this.send(() => {
      if (this.open === batch) this.open = undefined
      return this.hooks.write(id, batch.cells, batch.before)
    })
    this.open = batch
    return batch.done
  }
}
