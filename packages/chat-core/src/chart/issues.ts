import type { Chart, Seat } from '@simple/contracts'
import { type Box, sameBox } from './boxes'

export type IssueKind = 'loose' | 'empty' | 'noDuties' | 'sameDuty' | 'botAlone' | 'noLead'

export interface ChartIssue {
  kind: IssueKind
  /** Ghế cần xem, trống khi là chuyện của cả bộ phận. */
  seatId: string | null
  departmentId: string | null
  /** Tên ghế hoặc bộ phận. */
  title: string
  /** Với việc bị trùng: tên việc và ghế kia. */
  duty?: string
  other?: string
}

export const leadOf = (chart: Chart, box: Box) =>
  chart.seats.find((seat) => seat.lead && sameBox(seat, box))

/** Ghế mà ghế này báo cáo: trưởng tổ, rồi trưởng bộ phận, rồi người đứng đầu ban điều hành. */
export function bossOf(chart: Chart, seat: Seat): Seat | undefined {
  const { departmentId, teamId } = seat
  if (!departmentId) return undefined
  if (teamId && !seat.lead) {
    const lead = leadOf(chart, { departmentId, teamId })
    if (lead) return lead
  }
  const head = leadOf(chart, { departmentId, teamId: null })
  if (head && head.id !== seat.id) return head
  for (const { id, top } of chart.departments) {
    const lead =
      top && id !== departmentId ? leadOf(chart, { departmentId: id, teamId: null }) : null
    if (lead) return lead
  }
  return undefined
}

const plain = (text: string) => text.trim().toLocaleLowerCase()

export function issuesOf(chart: Chart, isBot: (id: string) => boolean): ChartIssue[] {
  const found: ChartIssue[] = []
  /** Việc và ghế đầu tiên nhận việc đó, để mỗi cặp trùng chỉ báo một lần. */
  const taken = new Map<string, Seat>()
  for (const seat of chart.seats) {
    const { id: seatId, departmentId, title } = seat
    const add = (kind: IssueKind, more?: Partial<ChartIssue>) =>
      found.push({ kind, seatId, departmentId, title, ...more })
    if (!departmentId) add('loose')
    if (!seat.holderId) add('empty')
    if (seat.duties.length === 0) add('noDuties')
    if (seat.holderId && isBot(seat.holderId) && departmentId) {
      const boss = bossOf(chart, seat)
      if (!boss?.holderId || isBot(boss.holderId)) add('botAlone')
    }
    for (const duty of seat.duties) {
      const other = taken.get(plain(duty))
      if (other && other.id !== seatId) add('sameDuty', { duty, other: other.title })
      if (!other) taken.set(plain(duty), seat)
    }
  }
  for (const { id, name } of chart.departments) {
    if (leadOf(chart, { departmentId: id, teamId: null })) continue
    found.push({ kind: 'noLead', seatId: null, departmentId: id, title: name })
  }
  return found
}
