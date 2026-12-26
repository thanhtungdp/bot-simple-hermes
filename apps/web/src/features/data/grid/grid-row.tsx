import { isOverdue } from '@simple/chat-core'
import type { CellValue, Field, TableRecord } from '@simple/contracts'
import { kindOf } from '@simple/contracts/table-values'
import { cx, Icon, Popup } from '@simple/ui-web'
import { memo, useState } from 'react'
import { CellPicker, isPicked } from '../cell-picker'
import { CellView } from '../cell-view'
import { CellInput } from './cell-input'
import { type Columns, ROW } from './geometry'

export type LeaveKey = 'Enter' | 'Tab' | 'Escape' | 'blur'

export interface RowActions {
  save: (row: TableRecord, field: Field, value: CellValue) => void
  leave: (key: LeaveKey, shift: boolean) => void
}

export interface RowProps {
  index: number
  /** Khoảng cách từ mép trên của lớp chứa các dòng. */
  top: number
  record: TableRecord | undefined
  columns: Columns
  /** Mọi cột của bảng, để biết việc đã xong chưa. */
  fields: readonly Field[]
  left: number
  right: number
  /** Cột có ô đang chọn, -1 là không ở dòng này. */
  active: number
  from: number
  to: number
  editing: 'open' | 'fresh' | null
  opened: boolean
  openLabel: string
  actions: RowActions
}

const NUMERIC = ['number', 'money']
export const isNumeric = (field: Field) => NUMERIC.includes(kindOf(field))

function GridCell({ props, col }: { props: RowProps; col: number }) {
  const { record, columns, active, actions } = props
  const [box, setBox] = useState<HTMLElement | null>(null)
  const field = columns.fields[col]
  if (!field) return null
  const isActive = active === col
  const picked = col >= props.from && col <= props.to
  const editing = isActive && record ? props.editing : null
  const value = record?.fields[field.id]
  return (
    <div
      ref={setBox}
      role="gridcell"
      aria-colindex={col + 2}
      aria-selected={picked}
      data-row={props.index}
      data-col={col}
      style={{ width: columns.widths[col], ...(col === 0 && { left: columns.number }) }}
      className={cx(
        'relative flex h-full shrink-0 items-center border-r border-b border-line px-3',
        col === 0 && 'sticky z-10 font-semibold',
        isNumeric(field) && 'justify-end',
        picked ? 'solid-picked' : props.opened ? 'solid-hover' : 'bg-surface',
        isActive && 'outline-2 -outline-offset-2 outline-accent',
      )}
    >
      {record ? (
        <CellView field={field} value={value} overdue={isOverdue(field, record, props.fields)} />
      ) : (
        <span className="h-3 w-2/3 rounded-full bg-secondary" />
      )}
      {editing && record && !isPicked(field) && field.type !== 'check' && (
        <CellInput
          field={field}
          value={value}
          fresh={editing === 'fresh'}
          onSave={(next) => actions.save(record, field, next)}
          onLeave={actions.leave}
        />
      )}
      {editing && record && isPicked(field) && box && (
        <Popup label={field.name} anchor={box} onClose={() => actions.leave('Escape', false)}>
          <CellPicker
            field={field}
            value={value}
            onChange={(next) => actions.save(record, field, next)}
            onDone={() => actions.leave('Escape', false)}
          />
        </Popup>
      )}
    </div>
  )
}

/** Một dòng của lưới. Chỉ vẽ các cột đang nằm trong khung nhìn, cột đầu luôn đứng yên bên trái. */
export const GridRow = memo(function GridRow(props: RowProps) {
  const { index, columns, left, right, opened } = props
  const cols: number[] = []
  for (let col = left; col <= right; col += 1) cols.push(col)
  const skipped = (columns.lefts[left] ?? 0) - (columns.widths[0] ?? 0)
  return (
    <div
      role="row"
      aria-rowindex={index + 2}
      className="group absolute left-0 flex"
      style={{ top: props.top, height: ROW, width: columns.number + columns.total }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={props.openLabel}
        data-open-row={index}
        style={{ width: columns.number }}
        className={cx(
          'sticky left-0 z-10 grid h-full shrink-0 place-items-center border-r border-b border-line text-[13px] text-muted tabular-nums',
          opened ? 'solid-hover' : 'bg-surface',
        )}
      >
        <span className={cx('group-hover:invisible', index >= 99_999 && 'text-[11px]')}>
          {index + 1}
        </span>
        <span className="invisible absolute text-accent group-hover:visible">
          <Icon name="expand" size={16} />
        </span>
      </button>
      <GridCell props={props} col={0} />
      {skipped > 0 && <span className="shrink-0" style={{ width: skipped }} />}
      {columns.fields.length > 1 &&
        cols.map((col) => <GridCell key={col} props={props} col={col} />)}
    </div>
  )
})
