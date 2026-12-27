import type { Chart } from '@simple/contracts'
import {
  type Box,
  boxAt,
  contentOf,
  DEPARTMENT_GAP,
  DEPARTMENT_HEAD,
  departmentRect,
  GAP,
  headOf,
  originOf,
  PAD,
  type Rect,
  SEAT_HEIGHT,
  SEAT_WIDTH,
  sameBox,
  seatRect,
  seatsIn,
  TEAM_HEAD,
  teamRect,
} from './boxes'

/** Lệch ít hơn mức này thì coi như muốn thẳng hàng. */
const SNAP = 18

const near = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.width + gap &&
  b.x < a.x + a.width + gap &&
  a.y < b.y + b.height + gap &&
  b.y < a.y + a.height + gap

/**
 * Giữ nguyên chỗ của `anchorId`, thứ nào bị nó đè thì dời xuống dưới, và cứ thế đẩy tiếp.
 * Trả về vị trí `y` mới của những thứ phải dời.
 */
export function pushDown(rects: Rect[], anchorId: string, gap: number): Map<string, number> {
  const moved = new Map<string, number>()
  const all = rects.map((rect) => ({ ...rect }))
  const queue = all.filter(({ id }) => id === anchorId)
  const settled = new Set<string>()
  for (let front = queue.shift(); front; front = queue.shift()) {
    settled.add(front.id)
    for (const rect of all) {
      if (settled.has(rect.id) || !near(front, rect, gap)) continue
      rect.y = front.y + front.height + gap
      moved.set(rect.id, rect.y)
      queue.push(rect)
    }
    queue.sort((a, b) => a.y - b.y)
  }
  return moved
}

/** Một thứ trong bộ phận vừa đổi chỗ hoặc lớn lên: đẩy các thứ bên cạnh, rồi đẩy các bộ phận bên cạnh. */
export function makeRoom(chart: Chart, box: Box, seatId?: string): Chart {
  const next = structuredClone(chart)
  const shift = <T extends { id: string; y: number }>(items: T[], moved: Map<string, number>) => {
    for (const item of items) item.y = moved.get(item.id) ?? item.y
  }
  if (seatId && (box.teamId || !box.departmentId)) {
    shift(next.seats, pushDown(seatsIn(next, box).map(seatRect), seatId, GAP))
  }
  const department = next.departments.find(({ id }) => id === box.departmentId)
  if (!department) return next
  const anchor = box.teamId ?? seatId
  if (anchor) {
    const moved = pushDown(contentOf(next, department), anchor, GAP)
    shift(next.seats, moved)
    shift(department.teams, moved)
  }
  const rects = next.departments.map((item) => departmentRect(next, item))
  shift(next.departments, pushDown(rects, department.id, DEPARTMENT_GAP))
  return next
}

/** Thẳng hàng với ghế gần nhất, và chen vào trên hoặc dưới ghế đang bị đè. */
function align(others: Rect[], x: number, y: number) {
  const spot = { x, y }
  const column = others.find((rect) => Math.abs(rect.x - x) <= SNAP)
  const row = others.find((rect) => Math.abs(rect.y - y) <= SNAP)
  if (column) spot.x = column.x
  if (row) spot.y = row.y
  const over = others
    .filter((rect) => near({ ...rect, id: '', ...spot, height: SEAT_HEIGHT }, rect, 0))
    .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]
  if (!over) return spot
  const overlap = SEAT_WIDTH - Math.abs(over.x - spot.x)
  // Chỉ chạm mép bên thì nhường sang ngang, không xô cả hàng xuống.
  if (overlap < SEAT_WIDTH / 3) {
    const right = spot.x > over.x
    const beside = right ? over.x + over.width + GAP : over.x - SEAT_WIDTH - GAP
    if (beside >= 0) return { x: beside, y: Math.abs(over.y - spot.y) <= SNAP ? over.y : spot.y }
  }
  const below = y > over.y
  return { x: over.x, y: below ? over.y + over.height + GAP : over.y }
}

/** Thả một ghế xuống nền vẽ. `x`, `y` là góc trái trên của ghế, tính trên nền. */
export function dropSeat(chart: Chart, seatId: string, x: number, y: number): Chart {
  const box = boxAt(chart, x + SEAT_WIDTH / 2, y + SEAT_HEIGHT / 2)
  const origin = originOf(chart, box)
  const next = structuredClone(chart)
  const seat = next.seats.find(({ id }) => id === seatId)
  if (!seat) return chart
  const others = seatsIn(next, box)
    .filter(({ id }) => id !== seatId)
    .map(seatRect)
  const spot = align(others, x - origin.x, y - origin.y)
  if (!sameBox(seat, box)) seat.lead = false
  Object.assign(seat, box, {
    x: Math.round(box.departmentId ? Math.max(PAD, spot.x) : spot.x),
    y: Math.round(box.departmentId ? Math.max(headOf(box), spot.y) : spot.y),
  })
  return makeRoom(next, box, seatId)
}

export function dropDepartment(chart: Chart, departmentId: string, x: number, y: number): Chart {
  const next = structuredClone(chart)
  const department = next.departments.find(({ id }) => id === departmentId)
  if (!department) return chart
  Object.assign(department, { x: Math.round(x), y: Math.round(y) })
  return makeRoom(next, { departmentId, teamId: null })
}

/** Bộ phận nằm dưới tên của tổ đang kéo, không có thì lấy bộ phận bị che nhiều nhất. */
export function teamTarget(chart: Chart, teamId: string, x: number, y: number): string | null {
  const from = chart.departments.find(({ teams }) => teams.some(({ id }) => id === teamId))
  const team = from?.teams.find(({ id }) => id === teamId)
  if (!from || !team) return null
  const { width, height } = teamRect(chart, from.id, team)
  const under = boxAt(chart, x + width / 2, y + TEAM_HEAD / 2).departmentId
  if (under) return under
  let best = { id: null as string | null, area: 0 }
  for (const department of chart.departments) {
    const rect = departmentRect(chart, department)
    const across = Math.min(x + width, rect.x + rect.width) - Math.max(x, rect.x)
    const down = Math.min(y + height, rect.y + rect.height) - Math.max(y, rect.y)
    const area = Math.max(0, across) * Math.max(0, down)
    if (area > best.area) best = { id: department.id, area }
  }
  return best.id
}

/** Thả một tổ. Thả vào bộ phận khác thì cả tổ, kèm các ghế, sang bộ phận đó. Ra ngoài thì ở lại chỗ cũ. */
export function dropTeam(chart: Chart, teamId: string, x: number, y: number): Chart {
  const next = structuredClone(chart)
  const from = next.departments.find(({ teams }) => teams.some(({ id }) => id === teamId))
  const team = from?.teams.find(({ id }) => id === teamId)
  if (!from || !team) return chart
  const target = teamTarget(chart, teamId, x, y)
  const to = next.departments.find(({ id }) => id === target) ?? from
  if (to !== from) {
    from.teams = from.teams.filter((item) => item !== team)
    to.teams.push(team)
    for (const seat of next.seats) if (seat.teamId === teamId) seat.departmentId = to.id
  }
  team.x = Math.round(Math.max(PAD, x - to.x))
  team.y = Math.round(Math.max(DEPARTMENT_HEAD, y - to.y))
  return makeRoom(next, { departmentId: to.id, teamId })
}

/** Chỗ trống dưới cùng trong một khung, cho ghế thêm bằng nút hoặc chuyển bằng danh sách. */
export function freeSpot(chart: Chart, box: Box) {
  const seats = seatsIn(chart, box)
  if (box.departmentId) {
    const y = Math.max(headOf(box), ...seats.map((seat) => seat.y + SEAT_HEIGHT + GAP))
    return { x: PAD, y }
  }
  return freeGround(chart)
}

/** Chỗ trống bên phải mọi thứ đang có trên nền vẽ. */
export function freeGround(chart: Chart) {
  const rects = [
    ...chart.departments.filter(({ top }) => !top).map((item) => departmentRect(chart, item)),
    ...seatsIn(chart, { departmentId: null, teamId: null }).map(seatRect),
  ]
  if (rects.length === 0) {
    const tops = chart.departments.map((item) => departmentRect(chart, item))
    return { x: 0, y: Math.max(0, ...tops.map((rect) => rect.y + rect.height + DEPARTMENT_GAP)) }
  }
  return {
    x: Math.max(...rects.map((rect) => rect.x + rect.width)) + DEPARTMENT_GAP,
    y: Math.min(...rects.map((rect) => rect.y)),
  }
}
