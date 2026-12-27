import { fieldOption, TYPE_ICONS } from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { Select, Spinner } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { FormulaResult, useChecked, useFormulaColumns } from './formula-result'

/** Chọn cột liên kết rồi chọn cột muốn lấy. Lưu thành công thức `{Khách.Điện thoại}`. */
export function LookupEditor(props: {
  table: Table
  fieldId: string | undefined
  value: string
  onChange: (value: string, name: string) => void
}) {
  const { t } = useLocale()
  const { table, fieldId, value, onChange } = props
  const columns = useFormulaColumns(table.id, fieldId)
  const checked = useChecked(table.id, fieldId, value)
  if (!columns) return <Spinner />
  const reachable = columns.flatMap(({ name, type, table: via, many }) =>
    via && !many
      ? [{ via, label: name.slice(via.length + 1), text: `{${name}}`, icon: TYPE_ICONS[type] }]
      : [],
  )
  const links = table.fields.filter(({ name }) => reachable.some(({ via }) => via === name))
  const picked = reachable.find(({ text }) => text === value)
  if (links.length === 0) return <p className="text-[14px] text-muted">{t('data.lookupNoLink')}</p>
  const pick = (text: string) =>
    onChange(text, reachable.find((item) => item.text === text)?.label ?? '')
  const via = picked?.via ?? links[0]?.name
  const choices = reachable.filter((item) => item.via === via)
  return (
    <div className="flex flex-col gap-4">
      <Select
        label={t('data.lookupVia')}
        options={links.map((field) => ({ ...fieldOption(field), value: field.name }))}
        value={via ?? ''}
        onChange={(next) => pick(reachable.find((item) => item.via === next)?.text ?? '')}
      />
      <Select
        label={t('data.lookupField')}
        options={choices.map(({ text, label, icon }) => ({ value: text, label, icon }))}
        value={picked?.text ?? ''}
        onChange={pick}
      />
      {picked && checked && <FormulaResult checked={checked} />}
    </div>
  )
}
