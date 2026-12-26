import { IMPORT_TYPES, type ImportColumn, type Target, withPrimary } from '@simple/chat-core'
import type { FieldType, Table } from '@simple/contracts'
import { isFileType } from '@simple/contracts/table-values'
import { Select, type SelectOption } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { PRIMARY_TYPES, TYPE_ICONS, typeLabel } from '../panels/field-types'

const SKIP = 'skip'
const keyOf = (target: Target) =>
  !target ? SKIP : 'field' in target ? `field:${target.field}` : `new:${target.create}`
const targetOf = (key: string): Target => {
  const [kind, value = ''] = key.split(':')
  if (kind === 'field') return { field: value }
  return kind === 'new' ? { create: value as FieldType } : null
}

/** Từng cột của file đi vào đâu. Đã đề nghị sẵn, chỉ cần sửa chỗ chưa đúng. */
export function ColumnMap(props: {
  columns: readonly ImportColumn[]
  table: Table | undefined
  canCreate: boolean
  onChange: (columns: ImportColumn[]) => void
}) {
  const { t } = useLocale()
  const { columns, table, canCreate, onChange } = props
  const first = table ? -1 : columns.findIndex(({ target }) => target)

  const optionsAt = (index: number): SelectOption<string>[] => [
    { value: SKIP, label: t('data.importSkip'), icon: 'close' },
    ...(table?.fields ?? [])
      .filter(({ type }) => !isFileType(type))
      .map(({ id, name, type }) => ({ value: `field:${id}`, label: name, icon: TYPE_ICONS[type] })),
    ...(canCreate ? IMPORT_TYPES : [])
      .filter((type) => index !== first || PRIMARY_TYPES.includes(type))
      .map((type) => {
        const label = t(typeLabel(type))
        return {
          value: `new:${type}`,
          label: table ? t('data.importNew', { type: label }) : label,
          icon: TYPE_ICONS[type],
        }
      }),
  ]
  const change = (index: number, target: Target) => {
    const next = columns.map((column, at) => {
      if (at === index) return { ...column, target }
      // Một cột của bảng chỉ nhận từ một cột của file.
      const clash =
        target && 'field' in target && column.target && 'field' in column.target
          ? column.target.field === target.field
          : false
      return clash ? { ...column, target: null } : column
    })
    onChange(table ? next : withPrimary(next))
  }
  return (
    <ul className="flex flex-col divide-y divide-line">
      {columns.map((column, index) =>
        column.name ? (
          <li key={column.name} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <p className={column.target ? 'truncate font-semibold' : 'truncate text-muted'}>
                {column.name}
              </p>
              <p className="truncate text-[13px] text-muted">{column.sample || '\u00A0'}</p>
            </div>
            <div className="max-w-[52%] shrink-0">
              <Select
                compact
                label={column.name}
                options={optionsAt(index)}
                value={keyOf(column.target)}
                onChange={(key) => change(index, targetOf(key))}
              />
            </div>
          </li>
        ) : null,
      )}
    </ul>
  )
}
