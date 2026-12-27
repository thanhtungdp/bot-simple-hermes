import type { TableRecord } from '@simple/contracts'
import type { DataApi } from './api'
import { sumOf } from './local-query'
import type { RowsQuery } from './row-types'
import { localToday } from './values'
import type { WholeTable } from './whole-table'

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

  async page(query: RowsQuery, offset: number, limit: number): Promise<{ items: TableRecord[] }> {
    const question = this.question(query)
    const known = this.whole?.ask(question)
    if (known) return { items: known.slice(offset, offset + limit) }
    return this.api.query({ tableId: this.tableId, ...question, offset, limit })
  }

  async total(query: RowsQuery): Promise<{ count: number; sums: Record<string, number | null> }> {
    const { sorts, ...question } = this.question(query)
    const { measures } = query
    const known = this.whole?.ask({ ...question, sorts }) ?? this.whole?.ask(question)
    if (known) {
      return {
        count: known.length,
        sums: Object.fromEntries(measures.map((id) => [id, sumOf(known, id)])),
      }
    }
    const { total } = await this.api.summary({
      tableId: this.tableId,
      ...question,
      measures: measures.map((field) => ({ field, fn: 'sum' as const })),
    })
    return {
      count: total.count,
      sums: Object.fromEntries(measures.map((id, index) => [id, total.values[index] ?? null])),
    }
  }
}
