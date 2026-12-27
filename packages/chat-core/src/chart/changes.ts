import type { Chart } from '@simple/contracts'
import { boxName, sameBox } from './boxes'

/** Một thay đổi giữa bản đang dùng và bản nháp. `from`, `to` là tên để đưa thẳng vào câu. */
export type ChartChange =
  | { kind: 'addDepartment' | 'removeDepartment'; name: string }
  | { kind: 'renameDepartment' | 'renameTeam' | 'renameSeat'; from: string; to: string }
  | { kind: 'addTeam' | 'removeTeam'; name: string; to: string }
  | { kind: 'addSeat' | 'removeSeat' | 'editSeat'; name: string }
  | { kind: 'moveSeat'; name: string; from: string; to: string }
  | { kind: 'holder'; name: string; holderId: string | null }
  | { kind: 'lead'; name: string; to: string }
  | { kind: 'layout' }

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((item) => [item.id, item]))

const teamsOf = ({ departments }: Chart) =>
  departments.flatMap(({ name, teams }) => teams.map((team) => ({ ...team, department: name })))

export function changesOf(live: Chart, draft: Chart): ChartChange[] {
  const list: ChartChange[] = []
  const before = byId(live.departments)
  const after = byId(draft.departments)
  for (const { id, name } of draft.departments) {
    const old = before.get(id)
    if (!old) list.push({ kind: 'addDepartment', name })
    else if (old.name !== name) list.push({ kind: 'renameDepartment', from: old.name, to: name })
  }
  for (const { id, name } of live.departments) {
    if (!after.has(id)) list.push({ kind: 'removeDepartment', name })
  }

  const oldTeams = byId(teamsOf(live))
  const newTeams = byId(teamsOf(draft))
  for (const { id, name, department } of newTeams.values()) {
    const old = oldTeams.get(id)
    if (!old) list.push({ kind: 'addTeam', name, to: department })
    else if (old.name !== name) list.push({ kind: 'renameTeam', from: old.name, to: name })
  }
  for (const { id, name, department } of oldTeams.values()) {
    if (!newTeams.has(id)) list.push({ kind: 'removeTeam', name, to: department })
  }

  const oldSeats = byId(live.seats)
  const newSeats = byId(draft.seats)
  for (const seat of draft.seats) {
    const { id, title: name } = seat
    const old = oldSeats.get(id)
    if (!old) {
      list.push({ kind: 'addSeat', name })
      continue
    }
    if (old.title !== name) list.push({ kind: 'renameSeat', from: old.title, to: name })
    if (!sameBox(old, seat)) {
      list.push({ kind: 'moveSeat', name, from: boxName(live, old), to: boxName(draft, seat) })
    }
    if (old.holderId !== seat.holderId) list.push({ kind: 'holder', name, holderId: seat.holderId })
    if (!old.lead && seat.lead) list.push({ kind: 'lead', name, to: boxName(draft, seat) })
    const wrote =
      JSON.stringify([old.goal, old.duties]) !== JSON.stringify([seat.goal, seat.duties])
    if (wrote) list.push({ kind: 'editSeat', name })
  }
  for (const { id, title } of live.seats) {
    if (!newSeats.has(id)) list.push({ kind: 'removeSeat', name: title })
  }
  // Còn khác nhau mà chưa kể ra được ở trên thì chỉ là đổi chỗ, đổi màu hoặc bỏ trưởng.
  if (list.length === 0 && JSON.stringify(live) !== JSON.stringify(draft)) {
    list.push({ kind: 'layout' })
  }
  return list
}
