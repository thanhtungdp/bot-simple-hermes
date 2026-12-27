import type { LinkedRecord, TableRecord } from '@simple/contracts'
import { MAX_LINKS } from '@simple/contracts/table-values'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Snapshots } from '../local-db'
import type { DataApi } from './api'
import { DataStore } from './data-store'
import { LinkSearch, pickable, toggleAll } from './link-search'
import { WHOLE } from './row-types'
import { TableRows } from './rows'

const row = (index: number, name = `Khách ${index}`): TableRecord => ({
  id: `r${index}`,
  seq: index + 1,
  fields: { name },
  createdAt: '2026-12-26T00:00:00.000Z',
  updatedAt: '2026-12-26T00:00:00.000Z',
})
const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, index) => row(from + index))
const total = (count: number) => async () => ({
  total: { key: null, label: '', count, values: [] },
  groups: [],
})
const link = (index: number): LinkedRecord => ({ id: `r${index}`, title: `Khách ${index}` })

describe('hỏi máy chủ ít lần hơn', () => {
  afterEach(() => void vi.useRealTimers())

  const open = async (count: number, more: object = {}) => {
    const query = vi.fn(async ({ offset, limit }: { offset: number; limit: number }) => ({
      items: range(offset, Math.min(count, offset + limit)),
      nextCursor: null,
    }))
    const api = { query, summary: vi.fn(total(count)), ...more }
    const report = vi.fn()
    const rows = new TableRows('t', api as unknown as DataApi, report)
    rows.open(WHOLE, count)
    await vi.waitFor(() => expect(rows.rowAt(0)).toBeDefined())
    return { rows, query, report }
  }

  it('tải sẵn khối kế tiếp, còn người khác sửa thì chỉ tải lại chỗ đang xem', async () => {
    const { rows, query } = await open(350)
    await vi.waitFor(() => expect(rows.rowAt(190)).toBeDefined())
    expect(rows.rowAt(200)).toBeUndefined()
    expect(query).toHaveBeenCalledTimes(2)
    rows.refresh()
    await vi.waitFor(() => expect(query).toHaveBeenCalledTimes(3))
    await new Promise((done) => setTimeout(done, 20))
    expect(query).toHaveBeenCalledTimes(3)
    rows.close()
  })

  it('mở bảng không tải hai lần, đổi kiểu cột mới phải tải lại', async () => {
    const { rows, query } = await open(5)
    rows.fit('a')
    await new Promise((done) => setTimeout(done, 300))
    expect(query).toHaveBeenCalledTimes(1)
    rows.fit('b')
    await vi.waitFor(() => expect(query).toHaveBeenCalledTimes(2))
    rows.close()
  })

  it('chọn liền nhiều dòng liên kết thì gộp lại, bị từ chối thì trả về đúng ô ban đầu', async () => {
    const waiting: ((ok: boolean) => void)[] = []
    const updateRecords = vi.fn(
      (_: string, [edit]: { id: string; fields: Record<string, unknown> }[]) =>
        new Promise((done, fail) => {
          waiting.push((ok) =>
            ok ? done({ items: [{ ...row(0), fields: edit?.fields }] }) : fail(new Error('Hỏng')),
          )
        }),
    )
    const { rows, report } = await open(3, { updateRecords })
    const pick = (upTo: number) =>
      rows.edit(row(0), { link: Array.from({ length: upTo }, (_, index) => link(index)) })
    const first = pick(1)
    await vi.waitFor(() => expect(waiting).toHaveLength(1))
    const rest = Promise.all([pick(2), pick(3), pick(4)])
    waiting[0]?.(true)
    expect(await first).toBe(true)
    await vi.waitFor(() => expect(waiting).toHaveLength(2))
    expect(updateRecords.mock.calls[1]?.[1][0]?.fields).toEqual({ link: ['r0', 'r1', 'r2', 'r3'] })
    expect(rows.rowAt(0)?.fields.link).toHaveLength(4)
    waiting[1]?.(false)
    expect(await rest).toEqual([false, false, false])
    expect(updateRecords).toHaveBeenCalledTimes(2)
    expect(report).toHaveBeenCalledOnce()
    expect(rows.rowAt(0)?.fields.link).toBeUndefined()
    rows.close()
  })

  it('dòng khác được sửa xen giữa thì không gộp vượt thứ tự', async () => {
    const sent: string[] = []
    const updateRecords = vi.fn(async (_: string, [edit]: { id: string }[]) => {
      sent.push(edit?.id ?? '')
      return { items: [] }
    })
    const { rows } = await open(3, { updateRecords })
    await Promise.all([
      rows.edit(row(0), { name: 'A' }),
      rows.edit(row(1), { name: 'B' }),
      rows.edit(row(0), { name: 'C' }),
    ])
    expect(sent).toEqual(['r0', 'r1', 'r0'])
    rows.close()
  })
})

describe('ô chọn dòng liên kết', () => {
  const COUNT = 700
  const setup = () => {
    const data = new DataStore({} as Snapshots)
    data.store.setState({ tables: { k: { id: 'k', fields: [{ id: 'name' }] } as never } })
    const query = vi.fn(async (input: { search?: string; limit: number; cursor?: string }) => {
      const found = range(0, COUNT).filter(({ fields }) =>
        String(fields.name).includes(input.search ?? ''),
      )
      const from = Number(input.cursor ?? 0)
      const to = from + input.limit
      return { items: found.slice(from, to), nextCursor: to < found.length ? String(to) : null }
    })
    const known = new Map()
    const make = () => new LinkSearch('k', data, known, { query } as unknown as DataApi)
    return { query, make }
  }
  const items = (links: LinkSearch) => links.store.getState().items

  it('mở lần sau là có ngay, kể cả phần đã cuộn tới', async () => {
    const { make } = setup()
    const first = make()
    first.open()
    expect(items(first)).toBeUndefined()
    await vi.waitFor(() => expect(items(first)).toHaveLength(60))
    await first.more()
    expect(items(first)).toHaveLength(260)
    first.close()
    const again = make()
    again.open()
    expect(items(again)).toHaveLength(260)
    await new Promise((done) => setTimeout(done))
    expect(items(again)).toHaveLength(260)
    expect(again.store.getState().more).toBe(true)
  })

  it('gõ tìm thì hiện ngay phần có trên máy, rồi máy chủ bổ sung', async () => {
    const { make, query } = setup()
    const links = make()
    links.open()
    await vi.waitFor(() => expect(items(links)).toHaveLength(60))
    links.search('khach 5')
    expect(items(links)?.map(({ title }) => title)).toContain('Khách 59')
    expect(query).toHaveBeenCalledTimes(1)
    links.search('Khách 65')
    expect(items(links)).toBeUndefined()
    await vi.waitFor(() => expect(items(links)).toHaveLength(11))
    expect(query).toHaveBeenCalledTimes(2)
    links.search('')
    expect(items(links)).toHaveLength(60)
  })

  it('chọn tất cả lấy đủ các trang, dừng khi quá số dòng cho phép', async () => {
    const links = setup().make()
    links.search('Khách 65')
    expect(await links.all()).toHaveLength(11)
    expect(links.store.getState()).toMatchObject({ more: false, searching: true })
    links.close()
    links.search('')
    expect((await links.all()).length).toBeGreaterThan(MAX_LINKS)
    links.close()
  })

  it('bấm chọn hết rồi bấm lại thì bỏ, dòng đang chọn không nhảy chỗ', () => {
    const found = [link(1), link(2)]
    const all = toggleAll([link(9)], found)
    expect(all.map(({ id }) => id)).toEqual(['r9', 'r1', 'r2'])
    expect(toggleAll(all, found)).toEqual([link(9)])
    const shown = pickable({ items: found, searching: false }, [link(2)], [link(2), link(7)])
    expect(shown?.map(({ id }) => id)).toEqual(['r7', 'r2', 'r1'])
  })
})
