import type { Table, TableRecord } from '@simple/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { Snapshots } from '../local-db'
import type { DataApi } from './api'
import { DataStore } from './data-store'
import { reuse } from './reuse'
import { TableRows } from './rows'

const record = (id: string, name: string): TableRecord => ({
  id,
  seq: 1,
  fields: { name },
  createdAt: '2026-12-26T00:00:00.000Z',
  updatedAt: '2026-12-26T00:00:00.000Z',
})
const QUERY = {
  filter: { match: 'all' as const, conditions: [] },
  sorts: [],
  search: '',
  measures: [],
}

/** Kho trên máy, sống lâu hơn một lần mở app. */
function disk() {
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

const page = (...names: string[]) => ({
  items: names.map((name, index) => record(`r${index}`, name)),
  nextCursor: null,
})
/** Một lần mở app: kho mới trong bộ nhớ, cùng một kho trên máy. */
async function launch(snapshots: Snapshots, query: () => Promise<unknown>, version = '1') {
  const store = new DataStore(snapshots)
  await store.hydrate(version)
  const api = {
    query: vi.fn(query),
    summary: vi.fn(async () => ({
      total: { key: null, label: '', count: 2, values: [] },
      groups: [],
    })),
  }
  const report = vi.fn()
  const rows = new TableRows('t', api as unknown as DataApi, report, store.shelfOf('t'))
  return { store, rows, api }
}
const names = (rows: TableRows) => [0, 1].map((index) => rows.rowAt(index)?.fields.name)
const never = () => new Promise<never>(() => {})

describe('nhớ lại dữ liệu đã xem', () => {
  it('mở lại bảng thì hiện ngay dòng cũ, bản mới về thì thay vào', async () => {
    const answers = [page('Một', 'Hai'), page('Một', 'Hai mới')]
    const { rows } = await launch(disk().snapshots, async () => answers.shift())
    rows.open(QUERY)
    await vi.waitFor(() => expect(names(rows)).toEqual(['Một', 'Hai']))
    const first = rows.rowAt(0)
    rows.close()
    rows.open(QUERY)
    expect(names(rows)).toEqual(['Một', 'Hai'])
    await vi.waitFor(() => expect(names(rows)).toEqual(['Một', 'Hai mới']))
    // Dòng không đổi thì vẫn là đúng bản cũ, để thẻ của nó không phải vẽ lại.
    expect(rows.rowAt(0)).toBe(first)
  })

  it('tắt app mở lại khi mạng chậm hay mất vẫn có dòng để xem', async () => {
    const { snapshots } = disk()
    const before = await launch(snapshots, async () => page('Một', 'Hai'))
    before.rows.open(QUERY)
    await vi.waitFor(() => expect(names(before.rows)).toEqual(['Một', 'Hai']))
    before.rows.close()
    const after = await launch(snapshots, never)
    after.rows.open(QUERY)
    await vi.waitFor(() => expect(names(after.rows)).toEqual(['Một', 'Hai']))
    expect(after.rows.store.getState().count).toBe(2)
  })

  it('lọc khác thì không lấy nhầm dòng của danh sách khác', async () => {
    const { snapshots } = disk()
    const { rows } = await launch(snapshots, async () => page('Một', 'Hai'))
    rows.open(QUERY)
    await vi.waitFor(() => expect(names(rows)).toEqual(['Một', 'Hai']))
    rows.close()
    const next = await launch(snapshots, never)
    next.rows.open({ ...QUERY, sorts: [{ field: 'name', desc: true }] })
    await new Promise((done) => setTimeout(done, 20))
    expect(next.rows.rowAt(0)).toBeUndefined()
  })

  it('không còn được xem hoặc app lên bản mới thì xóa bản cất', async () => {
    const { saved, snapshots } = disk()
    const open = async (version: string) => {
      const app = await launch(snapshots, async () => page('Một', 'Hai'), version)
      app.rows.open(QUERY)
      await vi.waitFor(() => expect(names(app.rows)).toEqual(['Một', 'Hai']))
      app.rows.close()
      return app
    }
    const kept = () => [...saved.keys()].filter((key) => key.startsWith('rows/'))
    const { store } = await open('1')
    expect(kept()).toHaveLength(1)
    store.forget('t')
    await vi.waitFor(() => expect(kept()).toHaveLength(0))
    await open('1')
    expect(kept()).toHaveLength(1)
    await new DataStore(snapshots).hydrate('2')
    expect(kept()).toHaveLength(0)
  })
})

describe('phần không được giữ trên máy', () => {
  const table = (change: object = {}) =>
    ({
      id: 't',
      sensitivity: 'normal',
      fields: [{ id: 'name', type: 'text', sensitivity: 'normal', formula: null }],
      ...change,
    }) as unknown as Table
  const viewed = async (shown: Table) => {
    const { saved, snapshots } = disk()
    const app = await launch(snapshots, async () => page('Một', 'Hai'))
    app.store.keep(shown)
    app.rows.open(QUERY)
    await vi.waitFor(() => expect(names(app.rows)).toEqual(['Một', 'Hai']))
    app.rows.close()
    return { ...app, kept: () => [...saved.keys()].filter((key) => key.startsWith('rows/')) }
  }

  it('bảng có nhãn Mật thì không cất dòng nào', async () => {
    expect((await viewed(table())).kept()).toHaveLength(1)
    expect((await viewed(table({ sensitivity: 'secret' }))).kept()).toHaveLength(0)
  })

  it('cột bị che đi hoặc vừa gắn nhãn Mật thì bỏ các dòng đã cất', async () => {
    const hidden = await viewed(table())
    hidden.store.keep(table({ fields: [] }))
    await vi.waitFor(() => expect(hidden.kept()).toHaveLength(0))
    const labelled = await viewed(table())
    labelled.store.keep(table({ sensitivity: 'secret' }))
    await vi.waitFor(() => expect(labelled.kept()).toHaveLength(0))
  })
})

describe('dùng lại phần không đổi', () => {
  it('giữ nguyên phần giống, chỉ thay phần khác, theo mã chứ không theo vị trí', () => {
    const before = [record('a', 'A'), record('b', 'B')]
    expect(reuse(before, structuredClone(before))).toBe(before)
    const next = reuse(before, [record('b', 'B'), record('a', 'Khác')])
    expect(next[0]).toBe(before[1])
    expect(next[1]?.fields.name).toBe('Khác')
    expect(reuse({ a: 1, b: 2 }, { a: 1 })).toEqual({ a: 1 })
  })
})
