import { addDepartment, addSeat, tidyChart } from '@simple/chat-core'
import type { Chart, Department } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import { Button, Icon } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useChartEdit, useChartModel } from './chart-context'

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

const EMPTY: Chart = { departments: [], seats: [] }

function sampleChart(t: (key: MessageKey) => string, me: string): Chart {
  let chart = EMPTY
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

/** Khi chưa có gì trên sơ đồ. */
export function Start({ onEmpty }: { onEmpty: () => void }) {
  const { t } = useLocale()
  const { id } = useMe()
  const { ui, canEdit } = useChartModel()
  const { edit } = useChartEdit()
  const editDraft = () => ui.setState({ editing: true })
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-4">
        <span className="text-accent">
          <Icon name="orgChart" size={48} />
        </span>
        <p className="text-lg font-semibold">{t(canEdit ? 'chart.start' : 'chart.none')}</p>
        {canEdit && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => {
                editDraft()
                edit(() => sampleChart(t, id))
              }}
            >
              {t('chart.startSample')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                editDraft()
                onEmpty()
              }}
            >
              {t('chart.startEmpty')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
