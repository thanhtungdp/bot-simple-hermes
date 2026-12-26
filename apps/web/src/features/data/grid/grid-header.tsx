import { columnType, isSortable, TYPE_ICONS, typeLabel } from '@simple/chat-core'
import type { Field } from '@simple/contracts'
import { cx, Icon, PopupButton, PopupItem } from '@simple/ui-web'
import { type PointerEvent, useRef } from 'react'
import { useLocale } from '../../../app/locale'
import { SensitivityMark } from '../sensitivity'
import { type Columns, HEAD } from './geometry'
import { isNumeric } from './grid-row'

export interface HeaderActions {
  onSort: (field: Field, desc: boolean) => void
  onFilter: (field: Field) => void
  onHide: (field: Field) => void
  onWidth: (field: Field, width: number) => void
  /** Chỉ có khi được sửa cột. */
  onEdit?: (field: Field) => void
  onAdd?: () => void
}

/** Kéo mép phải để đổi độ rộng. Trong lúc kéo chỉ dời vạch, thả ra mới vẽ lại cả lưới. */
function Resizer({
  width,
  label,
  onDone,
}: {
  width: number
  label: string
  onDone: (width: number) => void
}) {
  const start = useRef(0)
  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = event.clientX
  }
  const widthAt = (event: PointerEvent) =>
    Math.max(80, Math.min(800, Math.round(width + event.clientX - start.current)))
  return (
    <span
      title={label}
      onPointerDown={onPointerDown}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        event.currentTarget.style.transform = `translateX(${widthAt(event) - width}px)`
      }}
      onPointerUp={(event) => {
        event.currentTarget.style.transform = ''
        const next = widthAt(event)
        if (next !== width) onDone(next)
      }}
      className="absolute inset-y-0 -right-1 z-20 w-2 cursor-col-resize touch-none hover:bg-accent"
    />
  )
}

function HeadCell({
  field,
  col,
  columns,
  actions,
}: {
  field: Field
  col: number
  columns: Columns
  actions: HeaderActions
}) {
  const { t } = useLocale()
  const width = columns.widths[col] ?? 0
  const sortable = isSortable(field)
  return (
    <div
      role="columnheader"
      aria-colindex={col + 2}
      onContextMenu={(event) => {
        event.preventDefault()
        event.currentTarget.querySelector('button')?.click()
      }}
      style={{ width, ...(col === 0 && { left: columns.number }) }}
      className={cx(
        'relative flex h-full shrink-0 border-r border-b border-line solid-row',
        col === 0 && 'sticky z-10',
      )}
    >
      <PopupButton
        label={field.name}
        className="w-60"
        trigger={
          <button
            type="button"
            className={cx(
              'flex min-w-0 flex-1 items-center gap-1.5 px-3 text-left text-[14px] font-semibold hover:bg-hover',
              isNumeric(field) && 'justify-end',
            )}
          >
            <span className="text-muted" title={t(typeLabel(columnType(field)))}>
              <Icon name={TYPE_ICONS[columnType(field)]} size={16} />
            </span>
            <span title={field.name} className="truncate">
              {field.name}
            </span>
            <SensitivityMark item={field} />
            {field.formula?.error && (
              <span className="text-danger" title={field.formula.error}>
                <Icon name="alert" size={16} />
              </span>
            )}
          </button>
        }
      >
        {(close) => {
          const run = (task: () => void) => () => {
            close()
            task()
          }
          return (
            <>
              {actions.onEdit && (
                <PopupItem
                  leading={<Icon name="pencil" size={18} />}
                  onClick={run(() => actions.onEdit?.(field))}
                >
                  {t('data.editField')}
                </PopupItem>
              )}
              {sortable && (
                <>
                  <PopupItem
                    leading={<Icon name="chevronUp" size={18} />}
                    onClick={run(() => actions.onSort(field, false))}
                  >
                    {t('data.sortUp')}
                  </PopupItem>
                  <PopupItem
                    leading={<Icon name="chevronDown" size={18} />}
                    onClick={run(() => actions.onSort(field, true))}
                  >
                    {t('data.sortDown')}
                  </PopupItem>
                </>
              )}
              <PopupItem
                leading={<Icon name="filter" size={18} />}
                onClick={run(() => actions.onFilter(field))}
              >
                {t('data.filterBy')}
              </PopupItem>
              {col > 0 && (
                <PopupItem
                  leading={<Icon name="eyeOff" size={18} />}
                  onClick={run(() => actions.onHide(field))}
                >
                  {t('data.hideField')}
                </PopupItem>
              )}
            </>
          )
        }}
      </PopupButton>
      <Resizer
        width={width}
        label={t('data.resize')}
        onDone={(next) => actions.onWidth(field, next)}
      />
    </div>
  )
}

export function GridHeader(props: {
  columns: Columns
  left: number
  right: number
  actions: HeaderActions
}) {
  const { t } = useLocale()
  const { columns, left, right, actions } = props
  const skipped = (columns.lefts[left] ?? 0) - (columns.widths[0] ?? 0)
  const cols: number[] = []
  if (columns.fields.length > 1) for (let col = left; col <= right; col += 1) cols.push(col)
  const last = right === columns.fields.length - 1 || columns.fields.length === 1
  const cell = (col: number) => {
    const field = columns.fields[col]
    return (
      field && (
        <HeadCell key={field.id} field={field} col={col} columns={columns} actions={actions} />
      )
    )
  }
  return (
    <div
      role="row"
      aria-rowindex={1}
      className="sticky top-0 z-20 flex w-max"
      style={{ height: HEAD }}
    >
      <span
        className="sticky left-0 z-10 shrink-0 border-r border-b border-line solid-row"
        style={{ width: columns.number }}
      />
      {cell(0)}
      {skipped > 0 && <span className="shrink-0" style={{ width: skipped }} />}
      {cols.map(cell)}
      {last && actions.onAdd && (
        <button
          type="button"
          aria-label={t('data.addField')}
          title={t('data.addField')}
          onClick={actions.onAdd}
          className="grid w-14 shrink-0 place-items-center border-r border-b border-line solid-row text-muted hover:bg-hover"
        >
          <Icon name="plus" size={18} />
        </button>
      )}
    </div>
  )
}
