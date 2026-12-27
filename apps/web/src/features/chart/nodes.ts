import { CHANNEL_SOLIDS } from '@simple/brand'
import {
  type ChartIssue,
  departmentRect,
  SEAT_HEIGHT,
  SEAT_WIDTH,
  teamRect,
} from '@simple/chat-core'
import type { Chart, ChartTeam, Department, Seat } from '@simple/contracts'
import type { Node } from '@xyflow/react'
import type { Holder } from './holders'

export interface FrameData extends Record<string, unknown> {
  department: Department
  team: ChartTeam | null
  /** Số ghế bên trong. */
  count: number
  editing: boolean
}
export interface SeatData extends Record<string, unknown> {
  seat: Seat
  holder: Holder | undefined
  /** Người này ngồi mấy ghế. */
  seats: number
  issue: ChartIssue | undefined
  editing: boolean
}
export type FrameNode = Node<FrameData, 'frame'>
export type SeatNode = Node<SeatData, 'seat'>
export type ChartNode = FrameNode | SeatNode

/** Chỉ báo trên thẻ và trong chi tiết ghế những việc nhìn vào không thấy được. Đủ hết thì ở danh sách. */
export const HIDDEN_ISSUES: ChartIssue['kind'][] = ['sameDuty', 'botAlone']

/** Đặt trên khung để tìm nhanh nơi sắp thả. */
export const boxKey = (departmentId: string | null, teamId: string | null) =>
  `${departmentId ?? ''}/${teamId ?? ''}`

export const colorOf = ({ color }: Department) => CHANNEL_SOLIDS[color]

export function toNodes(
  chart: Chart,
  options: {
    editing: boolean
    holderOf: (id: string | null) => Holder | undefined
    issues: ChartIssue[]
  },
): ChartNode[] {
  const { editing, holderOf, issues } = options
  const nodes: ChartNode[] = []
  const frame = (department: Department, team: ChartTeam | null) => {
    const rect = team ? teamRect(chart, department.id, team) : departmentRect(chart, department)
    nodes.push({
      id: rect.id,
      type: 'frame',
      parentId: team ? department.id : undefined,
      position: { x: rect.x, y: rect.y },
      width: rect.width,
      height: rect.height,
      zIndex: team ? 1 : 0,
      selectable: false,
      dragHandle: '[data-grip]',
      // Nền của khung không nhận chuột, nên kéo ở đó là di chuyển cả sơ đồ. Chỉ thanh tên mới nhận.
      style: { pointerEvents: 'none' },
      data: {
        department,
        team,
        count: chart.seats.filter(({ departmentId, teamId }) =>
          team ? teamId === team.id : departmentId === department.id,
        ).length,
        editing,
      },
    })
  }
  for (const department of chart.departments) {
    frame(department, null)
    for (const team of department.teams) frame(department, team)
  }
  const sitting = new Map<string, number>()
  for (const { holderId } of chart.seats) {
    if (holderId) sitting.set(holderId, (sitting.get(holderId) ?? 0) + 1)
  }
  for (const seat of chart.seats) {
    nodes.push({
      id: seat.id,
      type: 'seat',
      parentId: seat.teamId ?? seat.departmentId ?? undefined,
      position: { x: seat.x, y: seat.y },
      width: SEAT_WIDTH,
      height: SEAT_HEIGHT,
      zIndex: 5,
      // Thẻ không kéo được, như khi xem hay khi dùng ngón tay, thì React Flow bỏ luôn phần bấm.
      style: { pointerEvents: 'all' },
      data: {
        seat,
        holder: holderOf(seat.holderId),
        seats: seat.holderId ? (sitting.get(seat.holderId) ?? 1) : 0,
        issue: issues.find(
          ({ seatId, kind }) => seatId === seat.id && HIDDEN_ISSUES.includes(kind),
        ),
        editing,
      },
    })
  }
  return nodes
}

const print = ({ position, parentId, width, height, data }: ChartNode) =>
  JSON.stringify([position, parentId, width, height, data])

/** Giữ lại những thẻ không đổi, để thả một ghế không phải vẽ lại cả sơ đồ. */
export function mergeNodes(before: ChartNode[], after: ChartNode[]): ChartNode[] {
  const known = new Map(before.map((node) => [node.id, node]))
  return after.map((node) => {
    const old = known.get(node.id)
    if (!old) return node
    if (!old.dragging && !old.className && old.zIndex === node.zIndex && print(old) === print(node))
      return old
    return { ...node, selected: old.selected } as ChartNode
  })
}
