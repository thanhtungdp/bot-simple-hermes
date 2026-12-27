import type { Table, TableRecord, WholePage } from '@simple/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { Snapshots } from '../local-db'
import type { DataApi } from './api'
import type { Asker } from './local-query'
import { WHOLE } from './row-types'
import { TableRows } from './rows'
import { WholeShelf } from './whole-shelf'
import { WholeTable } from './whole-table'

const row = (seq: number, name: string, updated = 0): TableRecord => ({
  id: `r${seq}`,
  seq,
  fields: { name },
  createdAt: '2026-12-27T00:00:00.000Z',
  updatedAt: `2026-12-27T00:00:0${updated}.000Z`,
})
const TABLE = {
  fields: [{ id: 'name', type: 'text', choices: [], formula: null, auto: null }],
} as unknown as Table

/** Máy chủ giả: giữ các dòng và biết dòng nào đổi từ lần nào. */
function server(rows: TableRecord[]) {
  const changes: { at: number; id: string }[] = []
  const state = { rows, shape: 'a', at: 1, kind: 'part' as WholePage['kind'] }
  const whole = vi.fn(
    async (_id: string, { since, after = 0 }: { since?: string; after?: number }) => {
      const base = {
        mark: `${state.shape}.${state.at}.0`,
        items: [],
        gone: [],
        next: null,
        watch: [],
      }
      if (state.kind === 'no') return { ...base, kind: 'no' as const }
      const [shape, from] = since?.split('.') ?? []
      if (shape === state.shape) {
        const ids = changes.filter(({ at }) => at >= Number(from)).map(({ id }) => id)
        const items = state.rows.filter(({ id }) => ids.includes(id))
        const gone = ids.filter((id) => !items.some((item) => item.id === id))
        return { ...base, kind: 'changes' as const, items, gone }
      }
      const items = state.rows.filter(({ seq }) => seq > after).slice(0, 2)
      const last = items.at(-1)?.seq ?? 0
      const more = state.rows.some(({ seq }) => seq > last)
      return { ...base, kind: 'part' as const, items, next: more ? last : null }
    },
  )
  const change = (next: TableRecord[], ...ids: string[]) => {
    state.rows = next
    for (const id of ids) changes.push({ at: state.at, id })
    state.at += 1
  }
  return { state, whole, change }
}
const disk = () => {
  const saved = new Map<string, string>()
  const under = (prefix: string) => [...saved].filter(([key]) => key.startsWith(prefix))
  const snapshots: Snapshots = {
    snapshots: async (prefix) => new Map(under(prefix)),
    saveSnapshot: async (key, body) => void saved.set(key, body),
    dropSnapshots: async (prefix) => {
      for (const [key] of under(prefix)) saved.delete(key)
    },
    trimSnapshots: async () => {},
  }
  return { saved, snapshots }
}
const launch = (
  whole: ReturnType<typeof server>['whole'],
  snapshots?: Snapshots,
  asker: () => Asker = () => ({ table: TABLE, viewer: null, tableOf: () => TABLE }),
) =>
  new WholeTable('t', {
    api: { whole: whole as unknown as DataApi['whole'] },
    options: { most: 100, viewer: null },
    shelf: new WholeShelf('t', snapshots),
    asker,
    need: async () => {},
  })
const names = (table: WholeTable, search?: string) =>
  table.ask({ search, today: '2026-12-27' })?.map(({ fields }) => fields.name)
const START = [row(1, 'Một'), row(2, 'Hai'), row(3, 'Ba')]

describe('giữ trọn một bảng nhỏ', () => {
  it('tải đủ các trang, lần sau chỉ lấy phần đã đổi', async () => {
    const { whole, change } = server(START)
    const table = launch(whole)
    expect(names(table)).toBeUndefined()
    await table.sync()
    expect(names(table)).toEqual(['Một', 'Hai', 'Ba'])
    expect(whole).toHaveBeenCalledTimes(2)
    change([row(1, 'Một mới', 1), row(3, 'Ba'), row(4, 'Bốn')], 'r1', 'r2', 'r4')
    await table.sync()
    expect(whole).toHaveBeenCalledTimes(3)
    expect(names(table)).toEqual(['Một mới', 'Ba', 'Bốn'])
    expect(names(table, 'mot')).toEqual(['Một mới'])
  })

  it('chưa biết khung bảng liên kết thì hỏi máy chủ, biết rồi thì trả lời ngay trên máy', async () => {
    const link = {
      id: 'link',
      type: 'link',
      linkTableId: 'k',
      choices: [],
      formula: null,
      auto: null,
    }
    const linked = { fields: [...TABLE.fields, link] } as unknown as Table
    let target: Table | undefined
    const { whole } = server(START)
    const table = launch(whole, undefined, () => ({
      table: linked,
      viewer: null,
      tableOf: () => target,
    }))
    await table.sync()
    expect(names(table, 'hai')).toBeUndefined()
    target = TABLE
    expect(names(table, 'hai')).toEqual(['Hai'])
  })

  it('câu trả lời đi chậm không đè lên bản vừa ghi', async () => {
    const { whole, change } = server(START)
    const table = launch(whole)
    await table.sync()
    change([row(1, 'Cũ', 1), row(2, 'Hai'), row(3, 'Ba')], 'r1')
    const slow = table.sync()
    table.put([row(1, 'Vừa ghi', 2)])
    await slow
    expect(names(table)?.[0]).toBe('Vừa ghi')
  })

  it('mở lại app thì có ngay từ máy, rồi chỉ hỏi phần đã đổi', async () => {
    const { saved, snapshots } = disk()
    const { whole, change, state } = server(START)
    const first = launch(whole, snapshots)
    const stop = first.use(() => {})
    await vi.waitFor(() => expect(saved.has('whole/t/meta')).toBe(true), 4_000)
    stop()
    change([row(1, 'Một'), row(2, 'Hai mới', 1), row(3, 'Ba')], 'r2')
    whole.mockClear()
    const next = launch(whole, snapshots)
    const seen: unknown[] = []
    next.use(() => seen.push(names(next)))
    await vi.waitFor(() => expect(seen).toHaveLength(2))
    expect(seen).toEqual([
      ['Một', 'Hai', 'Ba'],
      ['Một', 'Hai mới', 'Ba'],
    ])
    expect(whole).toHaveBeenCalledTimes(1)
    // Bảng lớn dần tới mức không giữ nữa thì bỏ khỏi máy.
    state.kind = 'no'
    await next.sync()
    expect(names(next)).toBeUndefined()
    expect([...saved.keys()].filter((key) => key.startsWith('whole/t/'))).toEqual([])
  })

  it('có bản trọn bảng thì lọc, sửa, thêm và xóa đều không hỏi lại từng trang', async () => {
    const { whole, change, state } = server(START)
    const query = vi.fn()
    const api = {
      query,
      summary: vi.fn(),
      updateRecords: async (_: string, [edit]: { id: string; fields: { name: string } }[]) => {
        const items = state.rows
          .filter(({ id }) => id === edit?.id)
          .map(({ seq }) => row(seq, edit?.fields.name ?? '', 1))
        change(
          state.rows.map((item) => items.find(({ id }) => id === item.id) ?? item),
          'r1',
        )
        return { items }
      },
      deleteRecords: async (_: string, ids: string[]) => {
        change(
          state.rows.filter(({ id }) => !ids.includes(id)),
          ...ids,
        )
      },
    }
    const table = launch(whole)
    await table.sync()
    const rows = new TableRows('t', api as unknown as DataApi, vi.fn(), undefined, table)
    const shown = () =>
      Array.from({ length: rows.store.getState().count ?? 0 }, (_, i) => rows.rowAt(i)?.fields.name)
    rows.open(WHOLE)
    await vi.waitFor(() => expect(shown()).toEqual(['Một', 'Hai', 'Ba']))
    const filter = { match: 'all', conditions: [{ field: 'name', op: 'contains', value: 'a' }] }
    rows.open({ ...WHOLE, filter } as typeof WHOLE)
    await vi.waitFor(() => expect(shown()).toEqual(['Hai', 'Ba']))
    rows.open(WHOLE)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    await rows.edit(row(1, 'Một'), { name: 'Sửa' })
    await rows.remove(['r2'])
    await vi.waitFor(() => expect(shown()).toEqual(['Sửa', 'Ba']))
    expect(query).not.toHaveBeenCalled()
    expect(api.summary).not.toHaveBeenCalled()
    rows.close()
  })
})
