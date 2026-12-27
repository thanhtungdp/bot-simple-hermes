import type { RecordGroups } from '@simple/contracts'

type Groups = Pick<RecordGroups, 'levels' | 'groups'>

/** Một nhóm ở một tầng. `first` là dòng đầu tiên của nhóm trong cả danh sách. */
export interface GroupNode {
  id: string
  level: number
  key: string | null
  /** Giá trị của các tầng ngoài và của chính nó. */
  keys: (string | null)[]
  first: number
  count: number
  values: (number | null)[]
  open: boolean
}

/** Nhóm nào đang thu gọn. `all` là thu gọn hết, trừ các nhóm trong `except`. */
export interface Folded {
  all: boolean
  except: readonly string[]
}
export const UNFOLDED: Folded = { all: false, except: [] }
const isOpen = ({ all, except }: Folded, id: string) => except.includes(id) === all

export const toggleFold = (folded: Folded, id: string): Folded => ({
  ...folded,
  except: folded.except.includes(id)
    ? folded.except.filter((item) => item !== id)
    : [...folded.except, id],
})

/** Một đoạn hàng liền nhau trên màn hình: hoặc một tiêu đề nhóm, hoặc các dòng dữ liệu liên tiếp. */
type Part = { line: number; row: number } & ({ head: GroupNode } | { count: number })

const add = (sum: (number | null)[], more: readonly (number | null)[]) =>
  more.map((value, index) => {
    const known = sum[index] ?? null
    if (value === null) return known
    return Number(((known ?? 0) + value).toPrecision(15))
  })

/** Các nhóm của mọi tầng theo thứ tự trên xuống, tầng ngoài đứng trước tầng trong. */
export function nodesOf({ levels, groups }: Groups, folded: Folded): GroupNode[] {
  const nodes: GroupNode[] = []
  const path: GroupNode[] = []
  let first = 0
  for (const { keys, count, values } of groups) {
    let same = true
    for (let level = 0; level < levels; level += 1) {
      const key = keys[level] ?? null
      const current = path[level]
      same &&= current !== undefined && current.key === key
      if (same && current) {
        current.count += count
        current.values = add(current.values, values)
        continue
      }
      const upTo = keys.slice(0, level + 1)
      const id = JSON.stringify(upTo)
      const open = isOpen(folded, id)
      const node = { id, level, key, keys: upTo, first, count, values: [...values], open }
      path[level] = node
      nodes.push(node)
    }
    first += count
  }
  return nodes
}

/**
 * Đổi qua lại giữa hàng trên màn hình và dòng trong danh sách. Danh sách vẫn là một dãy dòng đã sắp
 * xếp, nhóm chỉ chèn thêm tiêu đề và giấu các dòng đang thu gọn.
 */
export class GroupLines {
  readonly count: number
  private readonly parts: Part[] = []

  constructor({ levels, groups }: Groups, folded: Folded) {
    let line = 0
    /** Đang nằm trong một nhóm thu gọn ở tầng này. */
    let closed = Number.POSITIVE_INFINITY
    for (const node of nodesOf({ levels, groups }, folded)) {
      if (node.level > closed) continue
      closed = node.open ? Number.POSITIVE_INFINITY : node.level
      this.parts.push({ line, row: node.first, head: node })
      line += 1
      if (node.level < levels - 1 || !node.open) continue
      this.parts.push({ line, row: node.first, count: node.count })
      line += node.count
    }
    this.count = line
  }

  private find(test: (part: Part) => boolean): Part | undefined {
    let low = 0
    let high = this.parts.length
    while (low < high) {
      const middle = (low + high) >> 1
      const part = this.parts[middle]
      if (part && test(part)) low = middle + 1
      else high = middle
    }
    return this.parts[low - 1]
  }

  at(line: number): { head: GroupNode } | { row: number } | undefined {
    if (line >= this.count) return undefined
    const part = this.find((item) => item.line <= line)
    if (!part) return undefined
    return 'head' in part ? { head: part.head } : { row: part.row + line - part.line }
  }

  /** Dòng này đang nằm ở hàng nào. Đang bị thu gọn thì là tiêu đề của nhóm chứa nó. */
  lineOf(row: number): number {
    const part = this.find((item) => item.row <= row)
    if (!part) return 0
    return 'head' in part ? part.line : part.line + Math.min(row - part.row, part.count - 1)
  }

  isShown = (row: number) => {
    const part = this.find((item) => item.row <= row)
    return part !== undefined && 'count' in part && row < part.row + part.count
  }

  /** Tiêu đề của những nhóm đang chứa hàng này, để ghim ở đầu khung. */
  headsAt(line: number): GroupNode[] {
    const found: GroupNode[] = []
    let level = Number.POSITIVE_INFINITY
    let index = this.parts.length
    let low = 0
    while (low < index) {
      const middle = (low + index) >> 1
      if ((this.parts[middle]?.line ?? 0) <= line) low = middle + 1
      else index = middle
    }
    for (let at = low - 1; at >= 0 && level > 0; at -= 1) {
      const part = this.parts[at]
      if (!part || !('head' in part) || part.head.level >= level) continue
      level = part.head.level
      found.unshift(part.head)
    }
    return found
  }

  /** Các đoạn dòng cần có dữ liệu để vẽ từ hàng này tới hàng kia. Bỏ qua các dòng đang thu gọn. */
  spans(from: number, to: number): [number, number][] {
    const spans: [number, number][] = []
    for (const part of this.parts) {
      if (part.line > to) break
      if ('head' in part || part.line + part.count <= from) continue
      const start = part.row + Math.max(0, from - part.line)
      const end = part.row + Math.min(part.count - 1, to - part.line)
      const last = spans.at(-1)
      if (last && last[1] + 1 === start) last[1] = end
      else spans.push([start, end])
    }
    return spans
  }

  /**
   * Từ dòng này đi về hai phía, tới đâu thì gặp chỗ thu gọn. Vùng chọn không được vượt ra ngoài, để
   * không ai xóa nhầm các dòng không nhìn thấy.
   */
  runAt(row: number): [number, number] {
    let run: [number, number] = [row, row]
    for (const [from, to] of this.spans(0, this.count)) {
      if (row >= from && row <= to) run = [from, to]
    }
    return run
  }

  /** Tối đa `size` dòng đang hiện kể từ dòng này, bỏ qua các chỗ thu gọn. */
  shownFrom(row: number, size: number): [number, number][] {
    const found: [number, number][] = []
    let left = size
    for (const [from, to] of this.spans(0, this.count)) {
      if (left <= 0) break
      if (to < row) continue
      const start = Math.max(from, row)
      const end = Math.min(to, start + left - 1)
      found.push([start, end])
      left -= end - start + 1
    }
    return found
  }

  /** Dòng đang hiện gần nhất theo hướng đi, khi `row` rơi vào chỗ thu gọn. */
  nearest(row: number, way: 1 | -1): number | undefined {
    const spans = this.spans(0, this.count)
    if (way > 0) {
      const next = spans.find(([, to]) => to >= row)
      return next && Math.max(next[0], row)
    }
    const before = spans.findLast(([from]) => from <= row)
    return before && Math.min(before[1], row)
  }
}
