import type { TableRecord } from '@simple/contracts'
import { describe, expect, it, vi } from 'vitest'
import type { DataApi } from './api'
import { TableRows } from './rows'
import {
  guessType,
  parseClipboard,
  readPasted,
  readTyped,
  toClipboard,
  toggleLink,
  typingText,
} from './values'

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

type Mocks = Partial<Record<keyof DataApi, unknown>>

async function opened(patch: Mocks = {}) {
  const report = vi.fn()
  const query = vi.fn(async () => ({
    items: [record('a', 'Cũ'), record('b', 'Hai')],
    nextCursor: null,
  }))
  const api = {
    query,
    summary: vi.fn(async () => ({
      total: { key: null, label: '', count: 2, values: [] },
      groups: [],
    })),
    ...patch,
  }
  const rows = new TableRows('t', api as unknown as DataApi, report)
  rows.open(QUERY, 2)
  await vi.waitFor(() => expect(rows.rowAt(0)).toBeDefined())
  return { rows, query, report }
}
const nameAt = (rows: TableRows, index: number) => rows.rowAt(index)?.fields.name

describe('dữ liệu dán từ Excel', () => {
  it('ô có xuống dòng và ngoặc kép vẫn là một ô, chép ra rồi dán lại không đổi', () => {
    const cells = [
      ['A', 'dòng 1\ndòng 2'],
      ['nói "vâng"', ''],
    ]
    expect(parseClipboard(toClipboard(cells))).toEqual(cells)
    expect(parseClipboard('a\tb\r\nc\td\r\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })

  it('đoán loại cột', () => {
    expect(guessType(['12.000 đ', '5.000đ'])).toBe('money')
    expect(guessType(['10', '', '2,5'])).toBe('number')
    expect(guessType(['0901 234 567', '+84901234567'])).toBe('phone')
    expect(guessType(['01/12/2026'])).toBe('date')
    expect(guessType(['007', '010'])).toBe('text')
  })

  it('tên cột trùng hoặc trống được đặt lại', () => {
    const { fields, records } = readPasted('Tên\ttên\t\nA\tB\tC', 'Cột')
    expect(fields.map(({ name }) => name)).toEqual(['Tên', 'tên 2', 'Cột 3'])
    expect(records).toEqual([{ Tên: 'A', 'tên 2': 'B', 'Cột 3': 'C' }])
  })
})

describe('các dòng đang mở', () => {
  it('sửa thì hiện ngay, máy chủ từ chối thì trả lại và báo lỗi', async () => {
    let refuse: (error: Error) => void = () => {}
    const updateRecords = vi.fn(
      () =>
        new Promise((_, reject) => {
          refuse = reject
        }),
    )
    const { rows, report } = await opened({ updateRecords })
    const done = rows.edit(record('a', 'Cũ'), { name: 'Mới' })
    expect(nameAt(rows, 0)).toBe('Mới')
    await vi.waitFor(() => expect(updateRecords).toHaveBeenCalled())
    refuse(new Error('không được'))
    expect(await done).toBe(false)
    expect(nameAt(rows, 0)).toBe('Cũ')
    expect(report).toHaveBeenCalledOnce()
  })

  it('hoàn tác gửi lại giá trị cũ', async () => {
    const updateRecords = vi.fn(
      async (_: string, [row]: { id: string; fields: { name: string } }[]) => ({
        items: [record(row?.id ?? '', row?.fields.name ?? '')],
      }),
    )
    const { rows } = await opened({ updateRecords })
    await rows.edit(record('a', 'Cũ'), { name: 'Mới' })
    expect(nameAt(rows, 0)).toBe('Mới')
    await rows.undo()
    expect(nameAt(rows, 0)).toBe('Cũ')
    rows.close()
  })

  it('đóng rồi mở lại vẫn nghe được thay đổi của người khác', async () => {
    const { rows, query } = await opened()
    rows.refresh()
    rows.close()
    rows.open(QUERY, 2)
    await vi.waitFor(() => expect(rows.rowAt(0)).toBeDefined())
    const before = query.mock.calls.length
    rows.refresh()
    await vi.waitFor(() => expect(query.mock.calls.length).toBeGreaterThan(before))
    rows.close()
  })
})

describe('sửa ô số', () => {
  it('thêm chữ số vào số đang có không đổi thành số lẻ', () => {
    const field = { type: 'number' as const }
    expect(typingText(field, 1400, 'vi')).toBe('1400')
    expect(readTyped(field, `${typingText(field, 1400, 'vi')}0`)).toBe(14000)
  })
  it('mở ra rồi lưu lại vẫn đúng số cũ', () => {
    for (const type of ['number', 'money'] as const) {
      for (const locale of ['vi', 'en'] as const) {
        for (const value of [0, -5, 1400, 12_500_000, 2.5, 1.234, 1234.567, 0.125]) {
          expect(readTyped({ type }, typingText({ type }, value, locale))).toBe(value)
        }
      }
    }
  })
})

describe('chọn dòng liên kết', () => {
  const a = { id: 'a', title: 'A' }
  const b = { id: 'b', title: 'B' }
  it('chỉ chọn một thì dòng mới thay dòng cũ, bấm lại thì bỏ', () => {
    expect(toggleLink({ single: true }, [a], b)).toEqual([b])
    expect(toggleLink({ single: true }, [a], a)).toEqual([])
    expect(toggleLink({ single: false }, [a], b)).toEqual([a, b])
  })
})
