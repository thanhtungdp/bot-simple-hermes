import type { Chart } from '@simple/contracts'
import type { Tx } from '@simple/db'
import { AppError } from '../../kernel/errors'
import { findHolders } from './chart.repo'

const refuse = (message: string) => new AppError('bad_request', message)

/** Những điều luôn phải đúng, dù lời gọi đến từ web, API hay bot. */
export async function checkChart(tx: Tx, { departments, seats }: Chart) {
  const ids = [
    ...departments.flatMap(({ id, teams }) => [id, ...teams.map((team) => team.id)]),
    ...seats.map(({ id }) => id),
  ]
  if (new Set(ids).size < ids.length) throw refuse('Có mã bị dùng hai lần trong sơ đồ')

  const holders = await findHolders(
    tx,
    seats.flatMap(({ holderId }) => holderId ?? []),
  )
  const led = new Set<string>()
  for (const { title, departmentId, teamId, holderId, lead } of seats) {
    const department = departments.find(({ id }) => id === departmentId)
    if (departmentId && !department) throw refuse(`Ghế ${title} nằm ở bộ phận không có trong sơ đồ`)
    if (teamId && !department?.teams.some(({ id }) => id === teamId)) {
      throw refuse(`Ghế ${title} nằm ở tổ không thuộc bộ phận của nó`)
    }
    const holder = holderId && holders.get(holderId)
    if (holderId && !holder) {
      throw refuse(`Không tìm thấy người hoặc bot ngồi ghế ${title}`)
    }
    if (!lead) continue
    if (holder && holder.kind === 'bot')
      throw refuse(`Bot không đứng đầu được, hãy xếp người vào ghế ${title}`)
    const box = teamId ?? departmentId
    if (!box) throw refuse(`Ghế ${title} chưa thuộc bộ phận nào nên chưa đứng đầu được`)
    if (led.has(box)) throw refuse('Mỗi bộ phận hoặc tổ chỉ có một ghế đứng đầu')
    led.add(box)
  }
}
