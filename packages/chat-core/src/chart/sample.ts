import type { Chart, Department } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import { addDepartment, addSeat } from './edit'
import { tidyChart } from './tidy'

const PARTS: { name: MessageKey; seats: MessageKey[]; color: Department['color'] }[] = [
  {
    name: 'chart.sample.sales',
    seats: ['chart.sample.salesLead', 'chart.sample.salesSeat'],
    color: 'blue',
  },
  { name: 'chart.sample.making', seats: ['chart.sample.makingLead'], color: 'orange' },
  { name: 'chart.sample.store', seats: ['chart.sample.storeLead'], color: 'green' },
  { name: 'chart.sample.money', seats: ['chart.sample.moneyLead'], color: 'purple' },
]

export const EMPTY_CHART: Chart = { departments: [], seats: [] }
export const isEmptyChart = (chart: Chart | null | undefined) =>
  !chart || chart.departments.length + chart.seats.length === 0

/** Sơ đồ mẫu để bắt đầu, người đang mở ngồi ghế cao nhất. */
export function sampleChart(t: (key: MessageKey) => string, me: string): Chart {
  let chart = EMPTY_CHART
  const add = (
    name: MessageKey,
    seats: MessageKey[],
    look: Partial<Department>,
    holder?: string,
  ) => {
    const made = addDepartment(chart, t(name))
    chart = {
      ...made.chart,
      departments: made.chart.departments.map((item) =>
        item.id === made.id ? { ...item, ...look } : item,
      ),
    }
    seats.forEach((title, index) => {
      const seat = { title: t(title), lead: index === 0, holderId: holder ?? null }
      chart = addSeat(chart, { departmentId: made.id, teamId: null }, seat).chart
    })
  }
  add('chart.sample.top', ['chart.sample.boss'], { top: true, color: 'teal' }, me)
  for (const { name, seats, color } of PARTS) add(name, seats, { color })
  return tidyChart(chart)
}
