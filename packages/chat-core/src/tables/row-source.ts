import type { Condition, RecordGroups, Sort, TableRecord } from '@simple/contracts'
import type { DataApi } from './api'
import { groupLocally } from './local-groups'
import { sumOf } from './local-query'
import type { RowsQuery, RowsState } from './row-types'
import { localToday } from './values'
import type { WholeTable } from './whole-table'

/** Nhóm nhỏ thì sắp xếp cả bảng rồi lấy cũng nhanh. */
const BIG_GROUP = 2_000
/** Chữ dài hơn mức này được gom theo phần đầu, nên không lọc đúng bằng được. */
const CUT = 200

/**
 * Đoạn cần lấy nằm gọn trong một nhóm lớn thì hỏi đúng nhóm đó. Bảng triệu dòng nhờ vậy dùng được chỉ
 * mục, thay vì phải xếp lại cả bảng cho mỗi lần cuộn.
 */
function insideGroup(
  { groups: by = [], also = [], sorts }: RowsQuery,
  { levels, groups, exact }: RecordGroups,
  offset: number,
  limit: number,
) {
  if (!exact) return undefined
  let first = 0
  for (const { keys, count } of groups) {
    if (offset < first + count) {
      if (count < BIG_GROUP || offset + limit > first + count) return undefined
      if (keys.some((key) => key && key.length >= CUT)) return undefined
      const own = keys.map((key, index): Condition => {
        const field = by[index]?.field ?? ''
        return key === null ? { field, op: 'empty' } : { field, op: 'is', value: key }
      })
      return { also: [...also, ...own], sorts: sorts.slice(levels), offset: offset - first }
    }
    first += count
  }
  return undefined
}

/** Nơi lấy dòng: bản trọn bảng đang giữ trên máy nếu có, không thì máy chủ. */
export class RowSource {
  constructor(
    private readonly tableId: string,
    private readonly api: DataApi,
    readonly whole?: WholeTable,
  ) {}

  private question({ filter, also, sorts, search }: RowsQuery) {
    return { filter, also, sorts, search: search || undefined, today: localToday() }
  }

  async page(
    query: RowsQuery,
    offset: number,
    limit: number,
    groups?: RecordGroups | null,
  ): Promise<{ items: TableRecord[] }> {
    const question = this.question(query)
    const known = this.whole?.ask(question)
    if (known) return { items: known.slice(offset, offset + limit) }
    const inside = groups && insideGroup(query, groups, offset, limit)
    if (inside) return this.api.query({ tableId: this.tableId, ...question, ...inside, limit })
    return this.api.query({ tableId: this.tableId, ...question, offset, limit })
  }

  async total(query: RowsQuery): Promise<Pick<RowsState, 'sums' | 'groups'> & { count: number }> {
    const { sorts, ...question } = this.question(query)
    const { measures } = query
    const { tableId } = this
    // Máy này không chắc xếp giống máy chủ thì vẫn đếm được, nhưng nhóm phải hỏi: gom từ các dòng xếp
    // sai thứ tự sẽ ra một nhóm bị xé thành nhiều mảnh.
    const sorted = this.whole?.ask({ ...question, sorts })
    const known = sorted ?? this.whole?.ask(question)
    const grouped = async (by: Sort[]) =>
      (sorted && groupLocally(sorted, by, measures, this.whole?.fields ?? [])) ??
      this.api.groups({ tableId, ...question, groups: by, measures })
    const [total, groups] = await Promise.all([
      known ??
        this.api.summary({
          tableId,
          ...question,
          measures: measures.map((field) => ({ field, fn: 'sum' as const })),
        }),
      query.groups ? grouped(query.groups) : null,
    ])
    if (!('total' in total)) {
      const sums = Object.fromEntries(measures.map((id) => [id, sumOf(total, id)]))
      return { count: total.length, sums, groups }
    }
    const { count, values } = total.total
    const sums = Object.fromEntries(measures.map((id, index) => [id, values[index] ?? null]))
    return { count, sums, groups }
  }
}
