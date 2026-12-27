import type { Chart, ChartTeam, Department, Seat } from '@simple/contracts'

/** Cỡ các thứ trên nền vẽ, tính bằng điểm ảnh ở mức phóng 1. */
export const SEAT_WIDTH = 236
export const SEAT_HEIGHT = 62
export const GAP = 12
export const PAD = 12
export const DEPARTMENT_HEAD = 48
export const TEAM_HEAD = 40
/** Khoảng trống giữa hai bộ phận. */
export const DEPARTMENT_GAP = 28
const MIN_WIDTH = SEAT_WIDTH + PAD * 2

export interface Rect {
  id: string
  x: number
  y: number
  width: number
  height: number
}

/** Nơi chứa ghế. Cả hai trống là nền vẽ, ngoài mọi bộ phận. */
export interface Box {
  departmentId: string | null
  teamId: string | null
}

export const boxOf = ({ departmentId, teamId }: Box): Box => ({ departmentId, teamId })
export const sameBox = (a: Box, b: Box) =>
  a.departmentId === b.departmentId && a.teamId === b.teamId
export const seatsIn = (chart: Chart, box: Box) => chart.seats.filter((seat) => sameBox(seat, box))
export const headOf = ({ teamId }: Box) => (teamId ? TEAM_HEAD : DEPARTMENT_HEAD)

export const seatRect = ({ id, x, y }: Seat): Rect => ({
  id,
  x,
  y,
  width: SEAT_WIDTH,
  height: SEAT_HEIGHT,
})

/** Khung ôm vừa những thứ bên trong, và không nhỏ hơn một ghế. */
function around(rects: Rect[], head: number) {
  const width = Math.max(MIN_WIDTH, ...rects.map((rect) => rect.x + rect.width + PAD))
  const empty = rects.length === 0 ? head + SEAT_HEIGHT + PAD : 0
  const height = Math.max(empty, ...rects.map((rect) => rect.y + rect.height + PAD))
  return { width, height }
}

export function teamRect(chart: Chart, departmentId: string, team: ChartTeam): Rect {
  const seats = seatsIn(chart, { departmentId, teamId: team.id }).map(seatRect)
  return { id: team.id, x: team.x, y: team.y, ...around(seats, TEAM_HEAD) }
}

/** Ghế và tổ nằm trực tiếp trong một bộ phận. */
export const contentOf = (chart: Chart, { id, teams }: Department): Rect[] => [
  ...seatsIn(chart, { departmentId: id, teamId: null }).map(seatRect),
  ...teams.map((team) => teamRect(chart, id, team)),
]

export const departmentRect = (chart: Chart, department: Department): Rect => ({
  id: department.id,
  x: department.x,
  y: department.y,
  ...around(contentOf(chart, department), DEPARTMENT_HEAD),
})

const holds = (rect: Rect, x: number, y: number) =>
  x >= rect.x && y >= rect.y && x <= rect.x + rect.width && y <= rect.y + rect.height

/** Khung nằm dưới một điểm trên nền vẽ. Tổ nằm trong bộ phận nên được xét trước. */
export function boxAt(chart: Chart, x: number, y: number): Box {
  // Khung vẽ sau nằm đè lên trên, nên tìm từ cuối.
  for (const department of [...chart.departments].reverse()) {
    if (!holds(departmentRect(chart, department), x, y)) continue
    const team = department.teams.find((item) =>
      holds(teamRect(chart, department.id, item), x - department.x, y - department.y),
    )
    return { departmentId: department.id, teamId: team?.id ?? null }
  }
  return { departmentId: null, teamId: null }
}

/** Góc trái trên của một khung, tính trên nền vẽ. */
export function originOf(chart: Chart, { departmentId, teamId }: Box) {
  const department = chart.departments.find(({ id }) => id === departmentId)
  if (!department) return { x: 0, y: 0 }
  const team = department.teams.find(({ id }) => id === teamId)
  return { x: department.x + (team?.x ?? 0), y: department.y + (team?.y ?? 0) }
}

export const boxName = (chart: Chart, { departmentId, teamId }: Box) => {
  const department = chart.departments.find(({ id }) => id === departmentId)
  const team = department?.teams.find(({ id }) => id === teamId)
  return [department?.name, team?.name].filter(Boolean).join(', ')
}
