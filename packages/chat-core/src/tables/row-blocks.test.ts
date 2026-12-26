import type { RecordPage, TableRecord } from '@simple/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { DataApi } from './api'
import { BLOCK, type Blocks, putIn, takeOut } from './row-blocks'
import { TableRows } from './rows'

const row = (seq: number, fields: TableRecord['fields'] = {}): TableRecord => ({
  id: `r${seq}`,
  seq,
  fields,
  createdAt: '2026-12-26T00:00:00.000Z',
  updatedAt: '2026-12-26T00:00:00.000Z',
})
const range = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, index) => row(from + index))
const all = (blocks: Blocks) => [...blocks.values()].flat().map(({ seq }) => seq)

describe('dời một dòng giữa các khối', () => {
  it('bỏ một dòng thì các khối sau dồn lên, thêm lại thì về đúng chỗ', () => {
    const blocks: Blocks = new Map([
      [0, range(0, BLOCK)],
      [1, range(BLOCK, BLOCK + 5)],
    ])
    expect(takeOut(blocks, 'r3')).toBe(true)
    expect(blocks.get(0)).toHaveLength(BLOCK)
    expect(blocks.get(1)).toHaveLength(4)
    putIn(blocks, row(3), [], BLOCK + 4)
    expect(all(blocks)).toEqual(range(0, BLOCK + 5).map(({ seq }) => seq))
    expect(takeOut(blocks, 'không có')).toBe(false)
  })

  it('đặt theo cách sắp xếp, ô trống nằm cuối', () => {
    const blocks: Blocks = new Map([[0, [row(5, { n: 9 }), row(1, { n: 4 }), row(2)]]])
    const sorts = [{ field: 'n', desc: true }]
    putIn(blocks, row(7, { n: 6 }), sorts, 3)
    putIn(blocks, row(8), sorts, 4)
    expect(all(blocks)).toEqual([5, 7, 1, 2, 8])
  })

  it('chỗ của nó chưa tải tới thì không chen vào cuối phần đang có', () => {
    const blocks: Blocks = new Map([[0, range(0, BLOCK)]])
    putIn(blocks, row(900), [], 500)
    expect(all(blocks)).toHaveLength(BLOCK)
  })
})

describe('kéo thẻ sang cột khác', () => {
  it('câu trả lời hỏi từ trước lúc kéo không đưa thẻ về chỗ cũ, số đếm không nhảy lui', async () => {
    let items = [row(1, { n: 5 }), row(2, { n: 7 })]
    const waiting: (() => void)[] = []
    const query = vi.fn(async (): Promise<RecordPage> => {
      const answer = items
      if (query.mock.calls.length === 2) await new Promise<void>((done) => waiting.push(done))
      return { items: answer, nextCursor: null }
    })
    const summary = vi.fn(async () => ({
      total: { key: null, label: '', count: items.length, values: [12] },
      groups: [],
    }))
    const rows = new TableRows('t', { query, summary } as unknown as DataApi, vi.fn())
    rows.open({
      filter: { match: 'all', conditions: [] },
      sorts: [],
      search: '',
      measures: ['n'],
    })
    await vi.waitFor(() => expect(rows.store.getState().sums.n).toBe(12))

    rows.refresh()
    await vi.waitFor(() => expect(waiting).toHaveLength(1))
    const seen: [number | null, number][] = []
    const release = rows.move(row(1, { n: 5 }), 'out')
    expect(rows.store.getState()).toMatchObject({ count: 1, sums: { n: 7 } })
    rows.store.subscribe(({ count }) => seen.push([count, rows.rowAt(0)?.seq ?? 0]))
    for (const answer of waiting) answer()
    await new Promise((done) => setTimeout(done, 20))
    items = [row(2, { n: 7 })]
    release()
    await vi.waitFor(() => expect(query.mock.calls.length).toBeGreaterThan(2))
    await new Promise((done) => setTimeout(done, 20))
    expect(seen.every(([count, first]) => count === 1 && first === 2)).toBe(true)
    rows.close()
  })
})
