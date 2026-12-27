import { z } from 'zod'
import { Id, Timestamp } from './common'

export const MAX_DUTIES = 5
export const MAX_DEPARTMENTS = 60
export const MAX_TEAMS = 20
export const MAX_SEATS = 600

/** Điểm ảnh ở mức phóng 1. Ghế và tổ tính từ góc trái trên của khung chứa nó, bộ phận tính trên nền. */
const Place = z.number().int().min(-100_000).max(100_000)
const Name = z.string().trim().min(1).max(60)

export const DEPARTMENT_COLORS = [
  'slate',
  'blue',
  'green',
  'orange',
  'purple',
  'teal',
  'pink',
  'red',
] as const
export const DepartmentColor = z.enum(DEPARTMENT_COLORS)
export type DepartmentColor = z.infer<typeof DepartmentColor>

export const ChartTeam = z.object({ id: Id, name: Name, x: Place, y: Place })
export type ChartTeam = z.infer<typeof ChartTeam>

export const Department = z.object({
  id: Id,
  name: Name,
  color: DepartmentColor,
  top: z
    .boolean()
    .describe('Ban điều hành. Trưởng các bộ phận khác báo cáo cho người đứng đầu ở đây'),
  x: Place,
  y: Place,
  teams: z.array(ChartTeam).max(MAX_TEAMS),
})
export type Department = z.infer<typeof Department>

export const Seat = z.object({
  id: Id,
  departmentId: Id.nullable().describe('Trống là ghế chưa thuộc bộ phận nào'),
  teamId: Id.nullable(),
  title: Name,
  goal: z.string().trim().max(200),
  duties: z.array(z.string().trim().min(1).max(120)).max(MAX_DUTIES),
  holderId: Id.nullable().describe('Người hoặc bot đang ngồi. Trống là ghế trống'),
  lead: z.boolean().describe('Đứng đầu bộ phận hoặc tổ. Các ghế còn lại báo cáo cho ghế này'),
  x: Place,
  y: Place,
})
export type Seat = z.infer<typeof Seat>

export const Chart = z.object({
  departments: z.array(Department).max(MAX_DEPARTMENTS),
  seats: z.array(Seat).max(MAX_SEATS),
})
export type Chart = z.infer<typeof Chart>

export const ChartState = z.object({
  /** Bản cả công ty đang thấy. */
  live: Chart,
  /** Bản đang sửa, chỉ có khi người gọi được sửa sơ đồ. */
  draft: Chart.nullable(),
  holders: z
    .array(z.object({ id: Id, name: z.string(), kind: z.enum(['person', 'bot']) }))
    .describe('Tên của những người và bot có trong sơ đồ'),
  /** Tăng sau mỗi lần lưu. Gửi lại khi lưu để không đè lên phần người khác vừa sửa. */
  version: z.number().int(),
  publishedAt: Timestamp.nullable(),
})
export type ChartState = z.infer<typeof ChartState>
