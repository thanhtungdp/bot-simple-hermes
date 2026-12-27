import type { Chart, Department, Seat } from '@simple/contracts'
import {
  DEPARTMENT_GAP,
  DEPARTMENT_HEAD,
  departmentRect,
  GAP,
  PAD,
  SEAT_HEIGHT,
  SEAT_WIDTH,
  seatsIn,
  TEAM_HEAD,
  teamRect,
} from './boxes'

const STEP_X = SEAT_WIDTH + GAP
const STEP_Y = SEAT_HEIGHT + GAP
const COLUMNS = 3
/** Từ số ghế này trở lên thì xếp hai cột, trưởng ở giữa hàng trên. */
const TWO_COLUMNS_FROM = 4

/** Xếp ghế thành hàng, trưởng đứng đầu. Trả về `y` còn trống bên dưới. */
function layOut(seats: Seat[], top: number, columns: number, crown = false): number {
  const rest = [...seats].sort((a, b) => Number(b.lead) - Number(a.lead) || a.y - b.y || a.x - b.x)
  let y = top
  if (crown && rest[0]?.lead) {
    Object.assign(rest[0], { x: PAD + STEP_X / 2, y })
    rest.shift()
    y += STEP_Y
  }
  rest.forEach((seat, index) => {
    seat.x = PAD + (index % columns) * STEP_X
    seat.y = y + Math.floor(index / columns) * STEP_Y
  })
  return y + Math.ceil(rest.length / columns) * STEP_Y
}

function tidyInside(chart: Chart, department: Department) {
  const seats = seatsIn(chart, { departmentId: department.id, teamId: null })
  const columns = department.top
    ? Math.max(1, Math.min(seats.length, 4))
    : seats.length >= TWO_COLUMNS_FROM
      ? 2
      : 1
  const y = layOut(seats, DEPARTMENT_HEAD, columns, columns === 2 && !department.top)
  const perRow = Math.max(2, columns)
  let x = PAD
  let top = y
  let tallest = 0
  department.teams.forEach((team, index) => {
    layOut(seatsIn(chart, { departmentId: department.id, teamId: team.id }), TEAM_HEAD, 1)
    if (index > 0 && index % perRow === 0) {
      top += tallest + GAP
      x = PAD
      tallest = 0
    }
    Object.assign(team, { x, y: top })
    const { width, height } = teamRect(chart, department.id, team)
    x += width + GAP
    tallest = Math.max(tallest, height)
  })
}

/** Xếp gọn cả sơ đồ: ban điều hành ở trên, các bộ phận thành ba cột bên dưới, ghế lẻ ở cuối. */
export function tidyChart(chart: Chart): Chart {
  const next = structuredClone(chart)
  for (const department of next.departments) tidyInside(next, department)

  const size = (department: Department) => departmentRect(next, department)
  const tops = next.departments.filter(({ top }) => top)
  const start = tops.length ? Math.max(...tops.map((item) => size(item).height)) + 44 : 0
  const columns = Array.from({ length: COLUMNS }, () => ({ y: start, items: [] as Department[] }))
  for (const department of next.departments.filter(({ top }) => !top)) {
    const lowest = columns.reduce((best, column) => (column.y < best.y ? column : best))
    department.y = lowest.y
    lowest.y += size(department).height + DEPARTMENT_GAP
    lowest.items.push(department)
  }
  let x = 0
  for (const { items } of columns) {
    if (items.length === 0) continue
    for (const department of items) department.x = x
    x += Math.max(...items.map((item) => size(item).width)) + DEPARTMENT_GAP
  }
  const wide = tops.reduce((sum, item) => sum + size(item).width + DEPARTMENT_GAP, 0)
  let left = Math.max(0, Math.round((x - wide) / 2))
  for (const department of tops) {
    Object.assign(department, { x: left, y: 0 })
    left += size(department).width + DEPARTMENT_GAP
  }
  const bottom = Math.max(start, ...columns.map((column) => column.y))
  seatsIn(next, { departmentId: null, teamId: null }).forEach((seat, index) => {
    seat.x = (index % 4) * STEP_X
    seat.y = bottom + Math.floor(index / 4) * STEP_Y
  })
  return next
}
