import type { Chart, Department, Seat } from '@simple/contracts'
import { describe, expect, it } from 'vitest'
import {
  bossOf,
  changesOf,
  contentOf,
  departmentRect,
  dropDepartment,
  dropSeat,
  dropTeam,
  freeSpot,
  GAP,
  issuesOf,
  PAD,
  pushDown,
  type Rect,
  SEAT_HEIGHT,
  tidyChart,
} from '.'

const department = (id: string, change: Partial<Department> = {}): Department => ({
  id,
  name: id,
  color: 'blue',
  top: false,
  x: 0,
  y: 0,
  teams: [],
  ...change,
})
const seat = (id: string, departmentId: string | null, change: Partial<Seat> = {}): Seat => ({
  id,
  departmentId,
  teamId: null,
  title: id,
  goal: '',
  duties: [`việc của ${id}`],
  holderId: `người ${id}`,
  lead: false,
  x: 12,
  y: 48,
  ...change,
})
const of = (chart: Chart, id: string) => {
  const found = chart.seats.find((item) => item.id === id)
  if (!found) throw new Error(`Thiếu ghế ${id}`)
  return found
}
const part = (chart: Chart, id: string) => {
  const found = chart.departments.find((item) => item.id === id)
  if (!found) throw new Error(`Thiếu bộ phận ${id}`)
  return found
}
const overlaps = (rects: Rect[]) =>
  rects.flatMap((a, i) =>
    rects
      .slice(i + 1)
      .filter(
        (b) =>
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height,
      )
      .map((b) => `${a.id} đè ${b.id}`),
  )
/** Mọi chỗ bị đè lên nhau trong cả sơ đồ. */
const clashes = (chart: Chart) => [
  ...overlaps(chart.departments.map((item) => departmentRect(chart, item))),
  ...chart.departments.flatMap((item) => overlaps(contentOf(chart, item))),
]

const company = (): Chart =>
  tidyChart({
    departments: [
      department('ban', { top: true }),
      department('kd'),
      department('sx', { teams: [{ id: 'sc', name: 'Sơ chế', x: 0, y: 0 }] }),
      department('kho'),
      department('tc'),
    ],
    seats: [
      seat('gd', 'ban', { lead: true }),
      seat('tkd', 'kd', { lead: true }),
      seat('bh1', 'kd'),
      seat('bh2', 'kd'),
      seat('bh3', 'kd'),
      seat('tsx', 'sx', { lead: true }),
      seat('tt', 'sx', { teamId: 'sc', lead: true }),
      seat('cn', 'sx', { teamId: 'sc' }),
      seat('tk', 'kho', { lead: true }),
      seat('kt', 'tc', { lead: true }),
    ],
  })

describe('kéo thả', () => {
  it('xếp gọn thì không có gì đè lên nhau, trưởng đứng đầu', () => {
    const chart = company()
    expect(clashes(chart)).toEqual([])
    expect(of(chart, 'tkd').y).toBeLessThan(of(chart, 'bh1').y)
    expect(tidyChart(chart)).toEqual(chart)
  })

  it('thả lên một ghế thì chen vào, các ghế dưới dời xuống', () => {
    const chart = company()
    const { x, y } = part(chart, 'sx')
    const target = of(chart, 'tsx')
    const next = dropSeat(chart, 'bh1', x + target.x + 20, y + target.y + 15)
    expect(of(next, 'bh1')).toMatchObject({ departmentId: 'sx', teamId: null, x: target.x })
    expect(of(next, 'bh1').y).toBe(target.y + SEAT_HEIGHT + GAP)
    expect(clashes(next)).toEqual([])
    // Bản cũ giữ nguyên để còn hoàn tác.
    expect(of(chart, 'bh1').departmentId).toBe('kd')
  })

  it('khung lớn lên thì đẩy bộ phận bên dưới, không đè lên', () => {
    let chart = company()
    for (const id of ['bh1', 'bh2', 'bh3']) {
      const { x, y } = part(chart, 'kho')
      chart = dropSeat(chart, id, x + 20, y + 60)
    }
    expect(chart.seats.filter(({ departmentId }) => departmentId === 'kho')).toHaveLength(4)
    expect(clashes(chart)).toEqual([])
  })

  it('đổi bộ phận thì thôi làm trưởng, dời trong khung thì vẫn là trưởng', () => {
    const chart = company()
    const { x, y } = part(chart, 'kd')
    const { x: sx, y: sy } = of(chart, 'tkd')
    expect(of(dropSeat(chart, 'tkd', x + sx + 40, y + sy + 4), 'tkd').lead).toBe(true)
    const out = of(dropSeat(chart, 'tkd', 5000, 5000), 'tkd')
    expect(out).toMatchObject({ departmentId: null, lead: false, x: 5000, y: 5000 })
  })

  it('không cho ghế nằm đè lên tên khung hoặc lọt ra ngoài mép', () => {
    const chart = company()
    const { x, y } = part(chart, 'tc')
    const next = of(dropSeat(chart, 'bh1', x - 60, y - 20), 'bh1')
    expect(next.departmentId).toBe('tc')
    expect(next.x).toBeGreaterThanOrEqual(PAD)
    expect(next.y).toBeGreaterThanOrEqual(48)
  })

  it('thả tổ sang bộ phận khác thì các ghế đi theo, thả ra ngoài thì ở lại', () => {
    const chart = company()
    const { x, y } = part(chart, 'kho')
    const next = dropTeam(chart, 'sc', x + 12, y + 70)
    expect(next.departments.find(({ id }) => id === 'kho')?.teams).toHaveLength(1)
    expect(of(next, 'cn').departmentId).toBe('kho')
    expect(clashes(next)).toEqual([])
    expect(of(dropTeam(chart, 'sc', 9000, 9000), 'cn').departmentId).toBe('sx')
  })

  it('kéo bộ phận đè lên bộ phận khác thì bên kia nhường chỗ', () => {
    const chart = company()
    const target = part(chart, 'sx')
    const next = dropDepartment(chart, 'kho', target.x + 10, target.y + 10)
    expect(clashes(next)).toEqual([])
    expect(next.departments.find(({ id }) => id === 'kho')).toMatchObject({ y: target.y + 10 })
  })

  it('đẩy dây chuyền dừng lại được dù có nhiều thứ chồng nhau', () => {
    const rects = Array.from({ length: 200 }, (_, i) => ({
      id: `${i}`,
      x: (i % 5) * 40,
      y: i,
      width: 100,
      height: 50,
    }))
    const moved = pushDown(rects, '0', 10)
    const settled = rects.map((rect) => ({ ...rect, y: moved.get(rect.id) ?? rect.y }))
    expect(overlaps(settled).filter((line) => line.startsWith('0 '))).toEqual([])
  })

  it('ghế thêm bằng nút nằm dưới các ghế đang có', () => {
    const chart = company()
    const box = { departmentId: 'kho', teamId: null }
    expect(freeSpot(chart, box)).toEqual({ x: PAD, y: of(chart, 'tk').y + SEAT_HEIGHT + GAP })
  })
})

describe('báo cáo và chỗ cần xử lý', () => {
  it('báo cáo lên trưởng tổ, trưởng bộ phận rồi người đứng đầu công ty', () => {
    const chart = company()
    const boss = (id: string) => bossOf(chart, of(chart, id))?.id
    expect(['cn', 'tt', 'tsx', 'gd'].map(boss)).toEqual(['tt', 'tsx', 'gd', undefined])
  })

  it('nêu ghế trống, việc trùng, bot không người phụ trách và bộ phận chưa có trưởng', () => {
    const chart = company()
    of(chart, 'tk').holderId = null
    of(chart, 'bh2').duties = ['Việc Của bh1 ']
    of(chart, 'bh1').holderId = 'bot'
    of(chart, 'tkd').lead = false
    of(chart, 'gd').holderId = null
    const kinds = issuesOf(chart, (id) => id === 'bot').map(({ kind, title }) => `${kind} ${title}`)
    expect(kinds.sort()).toEqual(
      ['botAlone bh1', 'empty gd', 'empty tk', 'noLead kd', 'sameDuty bh2'].sort(),
    )
  })
})

it('kể ra từng thay đổi, chỉ đổi chỗ thì báo gọn một dòng', () => {
  const live = company()
  expect(changesOf(live, live)).toEqual([])
  expect(changesOf(live, dropDepartment(live, 'kho', 4000, 0))).toEqual([{ kind: 'layout' }])
  const draft = structuredClone(live)
  of(draft, 'bh1').holderId = null
  of(draft, 'bh2').title = 'Chăm sóc khách'
  draft.seats = draft.seats.filter(({ id }) => id !== 'bh3')
  draft.departments.push(department('Kỹ thuật'))
  expect(changesOf(live, draft)).toEqual([
    { kind: 'addDepartment', name: 'Kỹ thuật' },
    { kind: 'holder', name: 'bh1', holderId: null },
    { kind: 'renameSeat', from: 'bh2', to: 'Chăm sóc khách' },
    { kind: 'removeSeat', name: 'bh3' },
  ])
})
