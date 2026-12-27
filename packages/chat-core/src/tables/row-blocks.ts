import type { CellValue, Sort, TableRecord } from '@simple/contracts'

/** Mỗi lần tải một khối. Chỉ giữ vài chục khối gần chỗ đang xem nên bảng triệu dòng vẫn nhẹ máy. */
export const BLOCK = 100
export type Blocks = Map<number, TableRecord[]>

/** Xếp lại các dòng liền nhau thành từng khối. Khối nằm sau chỗ hở thì bỏ, vì đã lệch một dòng. */
function lay(blocks: Blocks, change: (rows: TableRecord[]) => void) {
  const first = Math.min(...blocks.keys())
  const rows: TableRecord[] = []
  for (let key = first; blocks.has(key); key += 1) rows.push(...(blocks.get(key) ?? []))
  change(rows)
  blocks.clear()
  for (let at = 0; at < Math.max(rows.length, 1); at += BLOCK) {
    blocks.set(first + at / BLOCK, rows.slice(at, at + BLOCK))
  }
}

export function takeOut(blocks: Blocks, id: string): boolean {
  if (![...blocks.values()].some((rows) => rows.some((row) => row.id === id))) return false
  lay(blocks, (rows) => {
    const at = rows.findIndex((row) => row.id === id)
    if (at >= 0) rows.splice(at, 1)
  })
  return true
}

/** Mã lựa chọn, mã người và liên kết không so được ở đây, thứ tự của chúng do máy chủ biết. */
const isId = (value: CellValue) =>
  typeof value === 'object' ? value !== null : /^[0-9a-f-]{36}$/.test(String(value))

/** Cùng cách xếp với máy chủ: ô trống nằm cuối, bằng nhau thì dòng tạo trước đứng trước. */
export function compareRows(a: TableRecord, b: TableRecord, sorts: readonly Sort[]): number {
  for (const { field, desc } of sorts) {
    const x = a.fields[field] ?? null
    const y = b.fields[field] ?? null
    if (x === y || isId(x) || isId(y)) continue
    if (x === null) return 1
    if (y === null) return -1
    const order =
      typeof x === 'string' && typeof y === 'string'
        ? x.localeCompare(y, 'vi')
        : Number(x) - Number(y)
    if (order !== 0) return desc ? -order : order
  }
  return a.seq - b.seq
}

/** Đặt một dòng vào đúng chỗ theo cách đang sắp xếp. Chỗ đó chưa tải thì thôi, cuộn tới sẽ tải. */
export function putIn(blocks: Blocks, row: TableRecord, sorts: readonly Sort[], count: number) {
  if (blocks.size === 0) return
  const start = Math.min(...blocks.keys()) * BLOCK
  lay(blocks, (rows) => {
    const at = rows.findIndex((item) => compareRows(item, row, sorts) > 0)
    if (at >= 0) rows.splice(at, 0, row)
    else if (start + rows.length >= count) rows.push(row)
  })
}

/** Thêm vào cuối danh sách. Khối cuối chưa tải thì thôi, cuộn tới sẽ tải. */
export function putLast(blocks: Blocks, rows: readonly TableRecord[], count: number) {
  rows.forEach((row, offset) => {
    const index = count + offset
    const block = blocks.get(Math.floor(index / BLOCK)) ?? []
    if (block.length !== index % BLOCK) return
    blocks.set(Math.floor(index / BLOCK), [...block, row])
  })
}

const MAX_BLOCKS = 40

/** Các đoạn dòng đang nằm trên màn hình. Lưới có nhóm thu gọn thì có nhiều đoạn rời nhau. */
export type Spans = readonly (readonly [number, number])[]

export const blocksIn = (spans: Spans, count: number | null): number[] => {
  const last = (count ?? BLOCK) - 1
  const found = new Set<number>()
  for (const [from, to] of spans) {
    const end = Math.floor(Math.min(to, last) / BLOCK)
    for (let at = Math.floor(Math.max(0, from) / BLOCK); at <= end; at += 1) found.add(at)
  }
  return [...found]
}

/** Giữ các khối gần chỗ đang xem nhất, bỏ bớt khối ở xa. */
export function keepNear(blocks: Map<number, TableRecord[]>, spans: Spans) {
  if (blocks.size <= MAX_BLOCKS) return
  const away = (block: number) =>
    Math.min(...spans.map(([from, to]) => Math.abs(block - (from + to) / 2 / BLOCK)))
  const farthest = [...blocks.keys()].sort((a, b) => away(b) - away(a))
  for (const block of farthest.slice(0, blocks.size - MAX_BLOCKS)) blocks.delete(block)
}

/** Thay các dòng đang giữ bằng bản mới của chúng. */
export function swapIn(blocks: Map<number, TableRecord[]>, rows: readonly TableRecord[]) {
  const byId = new Map(rows.map((row) => [row.id, row]))
  for (const [key, block] of blocks) {
    if (!block.some(({ id }) => byId.has(id))) continue
    blocks.set(
      key,
      block.map((row) => byId.get(row.id) ?? row),
    )
  }
}

/** Máy chủ nhận nhiều nhất chừng này dòng mỗi lần ghi. */
const WRITE_BATCH = 500

export const batches = <T>(items: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / WRITE_BATCH) }, (_, i) =>
    items.slice(i * WRITE_BATCH, (i + 1) * WRITE_BATCH),
  )
