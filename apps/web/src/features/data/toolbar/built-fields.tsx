import { fieldOption, groupFields } from '@simple/chat-core'
import type { Field, ViewConfig, ViewType } from '@simple/contracts'
import { isBuilt } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'
import { Select } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'

type Built = Pick<ViewConfig, 'by' | 'until' | 'tint'>
const NONE = ''
const LABELS: Partial<Record<ViewType, MessageKey>> = {
  calendar: 'data.dateBy',
  gantt: 'data.startBy',
  map: 'data.placeBy',
}

/** Các cột mà kiểu xem dựng quanh: chia nhóm, ngày bắt đầu và kết thúc, vị trí, màu. */
export function BuiltFields(props: {
  type: ViewType
  fields: readonly Field[]
  value: Built
  onChange: (part: Built) => void
}) {
  const { t } = useLocale()
  const { type, fields, value, onChange } = props
  if (!isBuilt(type)) return null
  const main = groupFields(type, fields)
  const by = main.find(({ id }) => id === value.by) ?? main[0]
  if (!by) return null
  const choices = fields.filter((field) => field.type === 'select')
  const ends = main.filter(({ id }) => id !== by.id)
  // Chưa ai chọn thì hiện đúng cột mà máy chủ sẽ tự chọn.
  const picked = (id: string | null | undefined, list: readonly Field[]) =>
    id === undefined ? (list[0]?.id ?? NONE) : (list.find((field) => field.id === id)?.id ?? NONE)
  return (
    <>
      <Select
        label={t(LABELS[type] ?? 'data.groupBy')}
        options={main.map(fieldOption)}
        value={by.id}
        onChange={(next) => onChange({ by: next, ...(value.until === next && { until: by.id }) })}
      />
      {type === 'gantt' && (
        <Select
          label={t('data.until')}
          options={[{ value: NONE, label: t('data.oneDay') }, ...ends.map(fieldOption)]}
          value={picked(value.until, ends)}
          onChange={(until) => onChange({ until: until || null })}
        />
      )}
      {(type === 'gantt' || type === 'map') && choices.length > 0 && (
        <Select
          label={t('data.tint')}
          options={[{ value: NONE, label: t('data.noTint') }, ...choices.map(fieldOption)]}
          value={picked(value.tint, choices)}
          onChange={(tint) => onChange({ tint: tint || null })}
        />
      )}
    </>
  )
}
