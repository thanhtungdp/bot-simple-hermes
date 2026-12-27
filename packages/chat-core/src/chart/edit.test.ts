import type { Chart } from '@simple/contracts'
import { expect, it } from 'vitest'
import { boxAt, SEAT_WIDTH } from './boxes'
import { addDepartment, addSeat, addTeam, moveSeat, removeBox, setLead } from './edit'

const EMPTY: Chart = { departments: [], seats: [] }

function sample() {
  const sales = addDepartment(EMPTY, 'Kinh doanh')
  const making = addDepartment(sales.chart, 'Sản xuất')
  const box = { departmentId: sales.id, teamId: null }
  const head = addSeat(making.chart, box, { title: 'Trưởng', lead: true })
  const seller = addSeat(head.chart, box, { title: 'Bán hàng' })
  return { chart: seller.chart, box, sales, making, head, seller }
}
const seat = (chart: Chart, id: string | null) => {
  const found = chart.seats.find((item) => item.id === id)
  if (!found) throw new Error('Không có ghế')
  return found
}

it('thêm bộ phận thì màu khác nhau và không chồng lên nhau', () => {
  const { chart } = sample()
  const [a, b] = chart.departments
  expect(a?.color).not.toBe(b?.color)
  expect((b?.x ?? 0) - (a?.x ?? 0)).toBeGreaterThan(SEAT_WIDTH)
})

it('mỗi khung một trưởng, chuyển sang khung khác thì thôi làm trưởng', () => {
  const { chart, head, seller, making } = sample()
  const changed = setLead(chart, seller.id ?? '', true)
  expect(seat(changed, head.id).lead).toBe(false)
  const moved = moveSeat(changed, seller.id ?? '', { departmentId: making.id, teamId: null })
  expect(seat(moved, seller.id)).toMatchObject({ departmentId: making.id, lead: false })
})

it('bỏ khung thì ghế ở nguyên chỗ trên màn hình', () => {
  const { chart, box, sales, seller } = sample()
  const withTeam = addTeam(chart, sales.id ?? '', 'Tổ 1')
  const teamId = withTeam.departments[0]?.teams[0]?.id ?? ''
  const inTeam = moveSeat(withTeam, seller.id ?? '', { ...box, teamId })
  const [department] = inTeam.departments
  const team = department?.teams[0]
  const before = seat(inTeam, seller.id)
  const x = before.x + (team?.x ?? 0) + (department?.x ?? 0)
  const y = before.y + (team?.y ?? 0) + (department?.y ?? 0)
  expect(boxAt(inTeam, x + 10, y + 10)).toEqual({ ...box, teamId })

  const noTeam = removeBox(inTeam, { ...box, teamId })
  expect(seat(noTeam, seller.id)).toMatchObject({ departmentId: sales.id, teamId: null })
  const gone = removeBox(inTeam, box)
  expect(gone.departments).toHaveLength(1)
  expect(seat(gone, seller.id)).toMatchObject({ departmentId: null, teamId: null, x, y })
})
