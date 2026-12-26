import type { Field, RowRule, Table } from '@simple/contracts'
import { Select } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'

const ALL = 'all'
const usable = ({ type, choices }: Field) =>
  type === 'person' || (type === 'select' && choices.length > 0)

/** Nhóm thấy dòng nào của một bảng: chọn cột quyết định, rồi chọn giá trị nếu là cột lựa chọn. */
export function RowRulePick(props: {
  table: Table
  rule: RowRule | undefined
  onChange: (rule: RowRule | null) => void
}) {
  const { t } = useLocale()
  const { table, rule } = props
  const fields = table.fields.filter(usable)
  if (fields.length === 0) return null
  const field = fields.find(({ id }) => id === rule?.fieldId)
  const pick = (id: string) => {
    const next = fields.find((item) => item.id === id)
    const value = next?.type === 'select' ? (next.choices[0]?.id ?? null) : null
    props.onChange(next ? { tableId: table.id, fieldId: next.id, value } : null)
  }
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-2">
      <Select
        compact
        label={table.name}
        options={[
          { value: ALL, label: t('data.rows.all') },
          ...fields.map(({ id, name, type }) => ({
            value: id,
            label: type === 'person' ? t('data.rows.mine', { name }) : name,
          })),
        ]}
        value={field?.id ?? ALL}
        onChange={pick}
      />
      {field?.type === 'select' && (
        <Select
          compact
          label={field.name}
          options={field.choices.map(({ id, name }) => ({ value: id, label: name }))}
          value={rule?.value ?? ''}
          onChange={(value) => props.onChange({ tableId: table.id, fieldId: field.id, value })}
        />
      )}
    </div>
  )
}
