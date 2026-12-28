import type { Field, TableRecord } from '@simple/contracts'
import { describe, expect, it } from 'vitest'
import {
  barCells,
  barOf,
  dayNumber,
  dayTicks,
  dragged,
  ganttFields,
  ganttSpan,
  isoOf,
  monthTicks,
} from './gantt'

const field = (id: string, type: string) => ({ id, type }) as Field
const FIELDS = [
  field('ten', 'text'),
  field('dau', 'date'),
  field('cuoi', 'date'),
  field('tt', 'select'),
]
const both = ganttFields(FIELDS, { by: 'dau', until: 'cuoi', tint: 'tt' })
const one = ganttFields(FIELDS, { by: 'dau', until: null })
const row = (fields: TableRecord['fields']) => ({ id: 'r', fields }) as TableRecord
const days = (from: string, to: string) => ({ from: dayNumber(from), to: dayNumber(to) })

describe('thanh Gantt', () => {
  it('đổi ngày qua lại và luôn bắt đầu từ thứ Hai', () => {
    expect(isoOf(dayNumber('2027-02-28') + 1)).toBe('2027-03-01')
    const { first } = ganttSpan('2026-12-27')
    expect(new Date(`${isoOf(first)}T00:00:00Z`).getUTCDay()).toBe(1)
  })

  it('đọc thanh khi đủ, thiếu hoặc ngược ngày', () => {
    if (!both || !one) throw new Error('thiếu cột')
    expect(barOf(row({ dau: '2027-01-02', cuoi: '2027-01-05' }), both)).toEqual(
      days('2027-01-02', '2027-01-05'),
    )
    expect(barOf(row({ cuoi: '2027-01-05' }), both)).toEqual(days('2027-01-05', '2027-01-05'))
    expect(barOf(row({ dau: '2027-01-08', cuoi: '2027-01-05' }), both)).toEqual(
      days('2027-01-08', '2027-01-08'),
    )
    expect(barOf(row({}), both)).toBeUndefined()
    expect(barOf(row({ dau: '2027-01-02', cuoi: '2027-01-05' }), one)).toEqual(
      days('2027-01-02', '2027-01-02'),
    )
  })

  it('kéo hai đầu không vượt qua nhau', () => {
    const bar = { from: 10, to: 12 }
    expect(dragged(bar, 'move', -3)).toEqual({ from: 7, to: 9 })
    expect(dragged(bar, 'from', 9)).toEqual({ from: 12, to: 12 })
    expect(dragged(bar, 'to', -9)).toEqual({ from: 10, to: 10 })
  })

  it('chỉ ghi các ô thật sự đổi', () => {
    if (!both || !one) throw new Error('thiếu cột')
    const full = row({ dau: '2027-01-02', cuoi: '2027-01-05' })
    const before = barOf(full, both)
    if (!before) throw new Error('thiếu thanh')
    expect(barCells(full, both, before, dragged(before, 'move', 1))).toEqual({
      dau: '2027-01-03',
      cuoi: '2027-01-06',
    })
    expect(barCells(full, both, before, dragged(before, 'to', 2))).toEqual({ cuoi: '2027-01-07' })
    // Chỉ có ngày đầu: dời thì ngày cuối vẫn trống, kéo dài ra thì mới có.
    const half = row({ dau: '2027-01-02' })
    const short = barOf(half, both)
    if (!short) throw new Error('thiếu thanh')
    expect(barCells(half, both, short, dragged(short, 'move', 1))).toEqual({ dau: '2027-01-03' })
    expect(barCells(half, both, short, dragged(short, 'to', 3))).toEqual({ cuoi: '2027-01-05' })
    // Chỉ có ngày cuối: dời thì chỉ ngày cuối đổi, kéo đầu ra thì ngày đầu mới có.
    const late = row({ cuoi: '2027-01-05' })
    const end = barOf(late, both)
    if (!end) throw new Error('thiếu thanh')
    expect(barCells(late, both, end, dragged(end, 'move', 1))).toEqual({ cuoi: '2027-01-06' })
    expect(barCells(late, both, end, dragged(end, 'from', -2))).toEqual({ dau: '2027-01-03' })
    // Chưa có ngày nào: vẽ thẳng một thanh.
    expect(barCells(row({}), both, undefined, days('2027-01-02', '2027-01-04'))).toEqual({
      dau: '2027-01-02',
      cuoi: '2027-01-04',
    })
    expect(barCells(row({}), one, undefined, days('2027-01-02', '2027-01-04'))).toEqual({
      dau: '2027-01-02',
    })
  })

  it('chia mốc theo tháng, quý, tuần', () => {
    const { from, to } = days('2026-12-20', '2027-02-03')
    expect(monthTicks(from, to, 1).map(({ iso, days: length }) => [iso, length])).toEqual([
      ['2026-12-01', 31],
      ['2027-01-01', 31],
      ['2027-02-01', 28],
    ])
    expect(monthTicks(from, to, 3).map(({ iso }) => iso)).toEqual(['2026-10-01', '2027-01-01'])
    expect(dayTicks(from, from + 9, 7).map(({ iso }) => iso)).toEqual([
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ])
  })
})
