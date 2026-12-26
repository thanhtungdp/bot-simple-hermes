import type { AutomationTrigger, Field } from '@simple/contracts'
import { Select } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { fieldOption } from '../panels/field-types'
import { dateFields, dayLabel, TRIGGER_ICONS, triggerLabel, watchable } from './draft'

const DAYS = [-30, -14, -7, -3, -2, -1, 0, 1, 2, 3, 7, 14, 30]
const HOURS = Array.from({ length: 24 }, (_, hour) => ({
  value: String(hour),
  label: `${String(hour).padStart(2, '0')}:00`,
}))

export function TriggerEditor(props: {
  trigger: AutomationTrigger
  fields: readonly Field[]
  onChange: (trigger: AutomationTrigger) => void
}) {
  const { t } = useLocale()
  const { trigger, fields, onChange } = props
  const dates = dateFields(fields)
  const [firstDate] = dates
  const types = (['created', 'updated', 'date'] as const).filter(
    (type) => type !== 'date' || firstDate,
  )
  const pick = (type: AutomationTrigger['type']) => {
    if (type === 'created') onChange({ type })
    if (type === 'updated') onChange({ type, field: null })
    if (type === 'date' && firstDate) onChange({ type, field: firstDate.id, days: -1, hour: 8 })
  }
  // Số ngày đặt qua API có thể không nằm trong danh sách có sẵn.
  const days =
    trigger.type === 'date' ? [...new Set([...DAYS, trigger.days])].sort((a, b) => a - b) : []
  return (
    <>
      <Select
        label={t('automation.when')}
        options={types.map((type) => ({
          value: type,
          label: t(triggerLabel(type)),
          icon: TRIGGER_ICONS[type],
        }))}
        value={trigger.type}
        onChange={pick}
      />
      {trigger.type === 'updated' && (
        <Select
          label={t('automation.watch')}
          options={[
            { value: '', label: t('automation.anyField') },
            ...watchable(fields).map(fieldOption),
          ]}
          value={trigger.field ?? ''}
          onChange={(field) => onChange({ ...trigger, field: field || null })}
        />
      )}
      {trigger.type === 'date' && (
        <>
          <Select
            label={t('automation.dateField')}
            options={dates.map(fieldOption)}
            value={trigger.field}
            onChange={(field) => onChange({ ...trigger, field })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label={t('automation.days')}
              options={days.map((day) => ({ value: String(day), label: dayLabel(t, day) }))}
              value={String(trigger.days)}
              onChange={(day) => onChange({ ...trigger, days: Number(day) })}
            />
            <Select
              label={t('automation.hour')}
              options={HOURS}
              value={String(trigger.hour)}
              onChange={(hour) => onChange({ ...trigger, hour: Number(hour) })}
            />
          </div>
        </>
      )}
    </>
  )
}
