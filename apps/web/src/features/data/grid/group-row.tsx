import type { GroupNode } from '@simple/chat-core'
import type { Field } from '@simple/contracts'
import { formatMoney, formatNumber } from '@simple/contracts/table-values'
import { cx, Icon, IconButton } from '@simple/ui-web'
import { memo } from 'react'
import { useLocale } from '../../../app/locale'
import { GroupLabel } from '../group-label'
import { type Columns, ROW } from './geometry'

/** Mỗi tầng thụt vào chừng này. */
const INDENT = 18

/** Tiêu đề của một nhóm: bấm để thu gọn, tổng tiền nằm thẳng cột của nó. */
export const GroupRow = memo(function GroupRow(props: {
  node: GroupNode
  /** Cột đang gom ở tầng này. */
  field: Field | undefined
  top: number
  columns: Columns
  left: number
  right: number
  /** Cột được cộng, theo đúng thứ tự của `node.values`. */
  measures: readonly string[]
  onToggle: (id: string) => void
  onAdd: ((node: GroupNode) => void) | undefined
}) {
  const { t, locale } = useLocale()
  const { node, field, columns, left, right, measures, onAdd } = props
  const skipped = (columns.lefts[left] ?? 0) - (columns.widths[0] ?? 0)
  const cols: number[] = []
  if (columns.fields.length > 1) for (let col = left; col <= right; col += 1) cols.push(col)
  const paint = node.level === 0 ? 'solid-row' : 'bg-surface'
  return (
    <div
      role="row"
      className="absolute left-0 flex"
      style={{ top: props.top, height: ROW, width: columns.number + columns.total }}
    >
      <div
        role="gridcell"
        tabIndex={-1}
        className={cx('sticky left-0 z-10 flex shrink-0 items-center border-b border-line', paint)}
        style={{
          width: columns.number + (columns.widths[0] ?? 0),
          paddingLeft: 8 + node.level * INDENT,
        }}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-expanded={node.open}
          onClick={() => props.onToggle(node.id)}
          className="flex h-full min-w-0 flex-1 items-center gap-2 text-left font-semibold"
        >
          <span
            className={cx('shrink-0 text-muted transition-transform', !node.open && '-rotate-90')}
          >
            <Icon name="chevronDown" size={18} />
          </span>
          {field && <GroupLabel field={field} value={node.key} />}
          <span className="shrink-0 text-[13px] font-normal text-muted tabular-nums">
            {formatNumber(node.count, locale)}
          </span>
        </button>
        {onAdd && (
          <IconButton
            icon="plus"
            label={t('data.addRow')}
            onClick={() => onAdd(node)}
            className="size-9 shrink-0 text-muted"
          />
        )}
      </div>
      {skipped > 0 && <span className="shrink-0" style={{ width: skipped }} />}
      {cols.map((col) => {
        const column = columns.fields[col]
        const sum = column && node.values[measures.indexOf(column.id)]
        return (
          <span
            key={col}
            style={{ width: columns.widths[col] }}
            className={cx(
              'flex h-full shrink-0 items-center justify-end border-b border-line px-3 text-[14px] font-semibold tabular-nums',
              paint,
            )}
          >
            <span className="truncate">
              {typeof sum === 'number' && formatMoney(sum, column?.currency, locale)}
            </span>
          </span>
        )
      })}
    </div>
  )
})
