import { dataApi, describeError } from '@simple/chat-core'
import type { BaseSharing, Field, RowRule, Table } from '@simple/contracts'
import { cx, Icon, Select, Spinner, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useData } from '../use-data'

const ALL = 'all'
const usable = ({ type, choices }: Field) =>
  type === 'person' || (type === 'select' && choices.length > 0)

/** Một bảng: chọn cột quyết định, rồi chọn giá trị nếu đó là cột lựa chọn. */
function TableRule(props: {
  table: Table
  rule: RowRule | undefined
  onChange: (rule: RowRule | null) => void
}) {
  const { t } = useLocale()
  const { table, rule } = props
  const fields = table.fields.filter(usable)
  const field = fields.find(({ id }) => id === rule?.fieldId)
  const pick = (id: string) => {
    const next = fields.find((item) => item.id === id)
    const value = next?.type === 'select' ? (next.choices[0]?.id ?? null) : null
    props.onChange(next ? { tableId: table.id, fieldId: next.id, value } : null)
  }
  return (
    <li className="flex min-h-11 flex-wrap items-center gap-2 py-1">
      <span className="min-w-20 flex-1 truncate text-sm">{table.name}</span>
      {fields.length === 0 ? (
        <span className="text-[13px] text-muted">{t('data.rows.noField')}</span>
      ) : (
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
      )}
      {field?.type === 'select' && (
        <Select
          compact
          label={field.name}
          options={field.choices.map(({ id, name }) => ({ value: id, label: name }))}
          value={rule?.value ?? ''}
          onChange={(value) => props.onChange({ tableId: table.id, fieldId: field.id, value })}
        />
      )}
    </li>
  )
}

/** Nhóm này thấy những dòng nào ở từng bảng. Đổi là lưu ngay. */
export function RowRules(props: {
  baseId: string
  groupId: string
  sharing: BaseSharing
  onSaved: (sharing: BaseSharing) => void
}) {
  const { t } = useLocale()
  const { baseId, groupId, sharing, onSaved } = props
  const summaries = useData((state) => state.bases?.find(({ id }) => id === baseId)?.tables)
  const ids = summaries?.map(({ id }) => id).join() ?? ''
  const [open, setOpen] = useState(false)
  const [tables, setTables] = useState<Table[]>()
  useEffect(() => {
    if (!open || !ids) return
    Promise.all(ids.split(',').map(dataApi.table)).then(setTables, (error) =>
      toast(describeError(t, error)),
    )
  }, [open, ids, t])
  const rules = sharing.groups.find(({ id }) => id === groupId)?.rules ?? []
  const everyone = sharing.groups.find(({ isDefault }) => isDefault)
  // Ở nhiều nhóm thì thấy phần gộp lại, nên nhóm mặc định thấy hết là quy tắc ở đây vô ích.
  const useless =
    everyone?.level &&
    everyone.id !== groupId &&
    rules.some(({ tableId }) => !everyone.rules.some((rule) => rule.tableId === tableId))
  const save = async (tableId: string, rule: RowRule | null) => {
    const next = [...rules.filter((item) => item.tableId !== tableId), ...(rule ? [rule] : [])]
    try {
      onSaved(await dataApi.setRowRules(baseId, groupId, next))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const names = summaries?.filter(({ id }) => rules.some(({ tableId }) => tableId === id))
  return (
    <div className="-mt-1 mb-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex max-w-full items-center gap-1 rounded-md py-1 text-[13px] text-muted hover:text-ink"
      >
        <span className="truncate">
          {names?.length
            ? t('data.rows.some', { tables: names.map(({ name }) => name).join(', ') })
            : t('data.rows.all')}
        </span>
        <span className={cx('shrink-0', open && 'rotate-180')}>
          <Icon name="chevronDown" size={14} />
        </span>
      </button>
      {useless && <p className="text-[13px] text-danger">{t('data.rows.useless')}</p>}
      {open &&
        (tables ? (
          <ul className="mt-1 border-line border-l-2 pl-3">
            {tables.map((table) => (
              <TableRule
                key={table.id}
                table={table}
                rule={rules.find(({ tableId }) => tableId === table.id)}
                onChange={(rule) => void save(table.id, rule)}
              />
            ))}
          </ul>
        ) : (
          <Spinner />
        ))}
    </div>
  )
}
