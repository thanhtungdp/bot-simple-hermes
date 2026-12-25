import { USAGE_PERIODS } from '@simple/contracts/limits'
import { Select } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { MEASURES, type Measure } from './format'

export interface Filters {
  days: number
  measure: Measure
}
export const START: Filters = { days: 7, measure: 'runs' }

export function UsageFilters(props: { value: Filters; onChange: (value: Filters) => void }) {
  const { t } = useLocale()
  const { value, onChange } = props
  return (
    <div className="flex flex-wrap gap-2">
      <Select
        compact
        label={t('usage.period')}
        options={USAGE_PERIODS.map((days) => ({
          value: String(days),
          label: t(`usage.days.${days}`),
        }))}
        value={String(value.days)}
        onChange={(days) => onChange({ ...value, days: Number(days) })}
      />
      <Select
        compact
        label={t('usage.measure')}
        options={MEASURES.map((measure) => ({ value: measure, label: t(`usage.${measure}`) }))}
        value={value.measure}
        onChange={(measure) => onChange({ ...value, measure })}
      />
    </div>
  )
}
