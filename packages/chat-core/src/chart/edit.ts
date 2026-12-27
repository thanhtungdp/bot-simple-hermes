import {
  type Chart,
  DEPARTMENT_COLORS,
  type Department,
  MAX_DEPARTMENTS,
  MAX_SEATS,
  type Seat,
} from '@simple/contracts'
import { type Box, contentOf, DEPARTMENT_HEAD, PAD, sameBox } from './boxes'
import { freeGround, freeSpot, makeRoom } from './drop'

const TITLE_MAX = 60

const seatOf = (chart: Chart, id: string) => chart.seats.find((seat) => seat.id === id)

/** Thêm một ghế vào khung, ở chỗ trống dưới cùng. */
export function addSeat(chart: Chart, box: Box, seat: Partial<Seat> & { title: string }) {
  const id = crypto.randomUUID()
  if (chart.seats.length >= MAX_SEATS) return { chart, id: null }
  const next = structuredClone(chart)
  next.seats.push({
    id,
    ...box,
    goal: '',
    duties: [],
    holderId: null,
    lead: false,
    ...freeSpot(chart, box),
    ...seat,
  })
  return { chart: makeRoom(next, box, id), id }
}

export const removeSeat = (chart: Chart, id: string): Chart => ({
  ...chart,
  seats: chart.seats.filter((seat) => seat.id !== id),
})

export const editSeat = (chart: Chart, id: string, change: Partial<Seat>): Chart => ({
  ...chart,
  seats: chart.seats.map((seat) => (seat.id === id ? { ...seat, ...change } : seat)),
})

/** Chuyển ghế sang khung khác bằng danh sách, không kéo. */
export function moveSeat(chart: Chart, id: string, box: Box): Chart {
  const seat = seatOf(chart, id)
  if (!seat || sameBox(seat, box)) return chart
  const next = editSeat(chart, id, { ...box, ...freeSpot(chart, box), lead: false })
  return makeRoom(next, box, id)
}

/** Mỗi khung chỉ có một ghế đứng đầu, chọn ghế này thì ghế cũ thôi đứng đầu. */
export function setLead(chart: Chart, id: string, lead: boolean): Chart {
  const chosen = seatOf(chart, id)
  if (!chosen) return chart
  return {
    ...chart,
    seats: chart.seats.map((seat) => {
      if (seat.id === id) return { ...seat, lead }
      return lead && seat.lead && sameBox(seat, chosen) ? { ...seat, lead: false } : seat
    }),
  }
}

export function addDepartment(chart: Chart, name: string) {
  const id = crypto.randomUUID()
  if (chart.departments.length >= MAX_DEPARTMENTS) return { chart, id: null }
  const used = chart.departments.map(({ color }) => color)
  // Màu còn chưa dùng trước, hết màu thì quay vòng.
  const color =
    DEPARTMENT_COLORS.slice(1).find((item) => !used.includes(item)) ??
    DEPARTMENT_COLORS[chart.departments.length % DEPARTMENT_COLORS.length] ??
    'slate'
  const department: Department = { id, name, color, top: false, ...freeGround(chart), teams: [] }
  const next = { ...chart, departments: [...chart.departments, department] }
  return { chart: makeRoom(next, { departmentId: id, teamId: null }), id }
}

export const editDepartment = (chart: Chart, id: string, change: Partial<Department>): Chart => ({
  ...chart,
  departments: chart.departments.map((item) => (item.id === id ? { ...item, ...change } : item)),
})

export function addTeam(chart: Chart, departmentId: string, name: string): Chart {
  const department = chart.departments.find(({ id }) => id === departmentId)
  if (!department) return chart
  const id = crypto.randomUUID()
  const bottoms = contentOf(chart, department).map(({ y, height }) => y + height + PAD)
  const team = { id, name, x: PAD, y: Math.max(DEPARTMENT_HEAD, ...bottoms) }
  const next = editDepartment(chart, departmentId, { teams: [...department.teams, team] })
  return makeRoom(next, { departmentId, teamId: id })
}

export const renameTeam = (chart: Chart, teamId: string, name: string): Chart => ({
  ...chart,
  departments: chart.departments.map((item) => ({
    ...item,
    teams: item.teams.map((team) => (team.id === teamId ? { ...team, name } : team)),
  })),
})

/** Bỏ khung, các ghế bên trong ở nguyên chỗ trên màn hình và thuộc về khung ngoài. */
export function removeBox(chart: Chart, box: Box): Chart {
  const department = chart.departments.find(({ id }) => id === box.departmentId)
  if (!department) return chart
  const { teams } = department
  const offset = (teamId: string | null) => teams.find(({ id }) => id === teamId) ?? { x: 0, y: 0 }
  if (box.teamId) {
    const { x, y } = offset(box.teamId)
    return {
      departments: chart.departments.map((item) =>
        item === department
          ? { ...item, teams: teams.filter(({ id }) => id !== box.teamId) }
          : item,
      ),
      seats: chart.seats.map((seat) =>
        sameBox(seat, box)
          ? { ...seat, teamId: null, lead: false, x: seat.x + x, y: seat.y + y }
          : seat,
      ),
    }
  }
  return {
    departments: chart.departments.filter((item) => item !== department),
    seats: chart.seats.map((seat) => {
      if (seat.departmentId !== department.id) return seat
      const { x, y } = offset(seat.teamId)
      return {
        ...seat,
        departmentId: null,
        teamId: null,
        lead: false,
        x: seat.x + x + department.x,
        y: seat.y + y + department.y,
      }
    }),
  }
}

/** Tên không được trống, nên gõ trống thì giữ tên cũ. */
export const cleanName = (text: string) => text.trim().slice(0, TITLE_MAX)
