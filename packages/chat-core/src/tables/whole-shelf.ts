import type { TableRecord } from '@simple/contracts'
import type { Snapshots } from '../local-db'

export const wholePrefix = (tableId: string) => `whole/${tableId}/`
export const WHOLES = 'whole/'
const RECENT = 'wholes'
/** Số bảng giữ trọn trên máy. Bảng lâu không mở thì bỏ. */
const KEPT = 12
/** Mỗi phần cất riêng, nên sửa một dòng chỉ ghi lại phần chứa nó. */
const PART = 1_000

interface Note {
  mark: string
  watch: string[]
}
interface Meta extends Note {
  parts: number[]
}

const breathe = () => new Promise<void>((done) => setTimeout(done))
const partOf = (seq: number) => Math.floor(seq / PART)

/** Chỗ cất một bảng xuống máy. Đọc và ghi đều chia nhỏ để màn hình không khựng. */
export class WholeShelf {
  /** Các phần đã đổi mà chưa cất. `all` là cất lại hết. */
  private dirty = new Set<number>()
  private all = false
  private life = 0
  private last: Promise<void> = Promise.resolve()

  constructor(
    private readonly tableId: string,
    /** Không có thì chỉ nhớ trong lúc app đang chạy. */
    private readonly snapshots: Snapshots | undefined,
  ) {}

  mark = (seq: number) => void this.dirty.add(partOf(seq))
  markAll = () => {
    this.all = true
  }

  drop() {
    this.life += 1
    this.dirty.clear()
    this.all = false
    void this.snapshots?.dropSnapshots(wholePrefix(this.tableId)).catch(() => {})
  }

  async load(): Promise<(Note & { rows: TableRecord[] }) | undefined> {
    if (!this.snapshots) return undefined
    try {
      const prefix = wholePrefix(this.tableId)
      const found = await this.snapshots.snapshots(prefix)
      const body = found.get(`${prefix}meta`)
      if (!body) return undefined
      const { mark, watch, parts } = JSON.parse(body) as Meta
      const rows: TableRecord[] = []
      for (const part of parts) {
        const items = found.get(prefix + part)
        if (!items) return undefined
        rows.push(...(JSON.parse(items) as TableRecord[]))
        await breathe()
      }
      return { mark, watch, rows }
    } catch {
      return undefined
    }
  }

  /** `mark` ghi sau cùng: tắt app giữa chừng thì lần sau chỉ lấy thừa vài dòng, không bao giờ sót. */
  save(rows: Iterable<TableRecord>, note: Note): Promise<void> {
    this.last = this.last.then(() => this.write(rows, note)).catch(() => {})
    return this.last
  }

  private async write(rows: Iterable<TableRecord>, note: Note) {
    const { snapshots, life, dirty, all } = this
    if (!snapshots) return
    this.dirty = new Set()
    this.all = false
    const prefix = wholePrefix(this.tableId)
    const parts = new Map<number, TableRecord[]>()
    for (const row of rows) {
      const part = partOf(row.seq)
      const items = parts.get(part)
      if (items) items.push(row)
      else parts.set(part, [row])
    }
    if (all) await snapshots.dropSnapshots(prefix)
    for (const [part, items] of parts) {
      if (!all && !dirty.has(part)) continue
      await breathe()
      if (life !== this.life) return
      await snapshots.saveSnapshot(prefix + part, JSON.stringify(items))
    }
    if (life !== this.life) return
    const meta: Meta = { ...note, parts: [...parts.keys()] }
    await snapshots.saveSnapshot(`${prefix}meta`, JSON.stringify(meta))
    await this.trim(snapshots)
  }

  private async trim(snapshots: Snapshots) {
    const known = (await snapshots.snapshots(RECENT)).get(RECENT)
    const before = known ? (JSON.parse(known) as string[]) : []
    if (before[0] === this.tableId) return
    const recent = [this.tableId, ...before.filter((id) => id !== this.tableId)]
    await snapshots.saveSnapshot(RECENT, JSON.stringify(recent.slice(0, KEPT)))
    for (const id of recent.slice(KEPT)) await snapshots.dropSnapshots(wholePrefix(id))
  }
}
