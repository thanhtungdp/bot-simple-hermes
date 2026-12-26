import { cellText, filesOf, isOverdue } from '@simple/chat-core'
import type { Field, Table, TableRecord } from '@simple/contracts'
import { kindOf } from '@simple/contracts/table-values'
import { cx, Icon } from '@simple/ui-web'
import { type DragEvent, memo } from 'react'
import { Link } from 'react-router'
import { useLocale } from '../../../app/locale'
import { CellView } from '../cell-view'
import { FileThumb } from '../files/file-thumb'
import { TYPE_ICONS } from '../panels/field-types'
import { useNameOf } from '../use-data'

const MAX_LINES = 6

export const RecordCard = memo(function RecordCard(props: {
  table: Table
  record: TableRecord
  fields: readonly Field[]
  to: string
  opened: boolean
  onDragStart?: ((event: DragEvent) => void) | undefined
  className?: string
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { table, record, fields, to, opened, onDragStart, className } = props
  const [primary] = table.fields
  const title = primary && cellText(primary, record.fields[primary.id], nameOf, locale)
  // Ảnh đầu tiên làm ảnh bìa của thẻ.
  const cover = fields.find(
    ({ type, id }) => (type === 'image' || type === 'images') && filesOf(record.fields[id])[0],
  )
  const picture = cover && filesOf(record.fields[cover.id])[0]
  const filled = fields.filter(({ id }) => {
    if (id === cover?.id) return false
    const value = record.fields[id]
    return value !== undefined && value !== null && value !== false
  })
  return (
    <Link
      to={to}
      data-record={record.id}
      draggable={Boolean(onDragStart)}
      onDragStart={onDragStart}
      className={cx(
        'flex flex-col gap-1.5 rounded-2xl border-[1.5px] bg-surface p-3 hover:border-accent',
        opened ? 'border-accent' : 'border-line',
        className,
      )}
    >
      {picture && <FileThumb file={picture} className="mb-1 aspect-[16/10] w-full rounded-xl" />}
      <span className="line-clamp-2 font-semibold wrap-anywhere">{title || t('data.unnamed')}</span>
      {filled.slice(0, MAX_LINES).map((field) => (
        <span key={field.id} className="flex min-w-0 items-center gap-2 text-[14px]">
          <span className="text-muted" title={field.name}>
            <Icon name={TYPE_ICONS[field.type]} size={16} />
          </span>
          <span className={cx('flex min-w-0', kindOf(field) !== 'number' && 'flex-1')}>
            {kindOf(field) === 'check' ? (
              <span title={field.name} className="truncate">
                {field.name}
              </span>
            ) : (
              <CellView
                field={field}
                value={record.fields[field.id]}
                overdue={isOverdue(field, record, table.fields)}
              />
            )}
          </span>
          {kindOf(field) === 'number' && (
            <span className="max-w-1/2 truncate text-[13px] text-muted">{field.name}</span>
          )}
        </span>
      ))}
    </Link>
  )
})
