import type { RowsState } from '@simple/chat-core'
import { formatMoney, formatNumber } from '@simple/contracts/table-values'
import { cx } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { type Columns, HEAD } from './geometry'

/** Chân bảng: số dòng và tổng của các cột tiền, theo đúng bộ lọc đang dùng. */
export function GridFooter(props: {
  columns: Columns
  left: number
  right: number
  state: RowsState
}) {
  const { t, locale } = useLocale()
  const { columns, left, right, state } = props
  const skipped = (columns.lefts[left] ?? 0) - (columns.widths[0] ?? 0)
  const cell = (col: number) => {
    const field = columns.fields[col]
    if (!field) return null
    const sum = state.sums[field.id]
    return (
      <span
        key={field.id}
        style={{ width: columns.widths[col], ...(col === 0 && { left: columns.number }) }}
        className={cx(
          'flex h-full shrink-0 items-center border-t border-r border-line solid-row px-3 font-semibold tabular-nums',
          col === 0 ? 'sticky z-10' : 'justify-end',
        )}
      >
        <span className="truncate">
          {col === 0
            ? state.count !== null && t('data.count', { count: formatNumber(state.count, locale) })
            : typeof sum === 'number' && formatMoney(sum, field.currency, locale)}
        </span>
      </span>
    )
  }
  const cols: number[] = []
  if (columns.fields.length > 1) for (let col = left; col <= right; col += 1) cols.push(col)
  return (
    <div className="sticky bottom-0 z-20 flex w-max" style={{ height: HEAD }}>
      <span
        className="sticky left-0 z-10 shrink-0 border-t border-r border-line solid-row"
        style={{ width: columns.number }}
      />
      {cell(0)}
      {skipped > 0 && <span className="shrink-0" style={{ width: skipped }} />}
      {cols.map(cell)}
    </div>
  )
}
