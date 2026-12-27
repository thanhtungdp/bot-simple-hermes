import { filesOf, linksOf, shownAs } from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import { formatDate, formatMoney, formatNumber } from '@simple/contracts/table-values'
import { cx, Icon } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { ChoiceChip } from './choice-chip'
import { FileStrip } from './files/file-strip'
import { PersonChip } from './person-chip'

/** Ô nối tới hàng trăm dòng thì vẽ vài tên đầu và ghi số dòng, để lưới cuộn vẫn nhẹ. */
const MAX_CHIPS = 8

/** Ô đánh dấu, chỉ để nhìn. Nơi chứa nó lo việc bấm. */
export function CheckMark({ on }: { on: boolean }) {
  return (
    <span
      className={cx(
        'grid size-5 place-items-center rounded-md border-[1.5px]',
        on ? 'border-accent bg-accent text-on-accent' : 'border-field-line',
      )}
    >
      {on && <Icon name="check" size={14} />}
    </span>
  )
}

/** Cách hiện giá trị của từng loại cột, dùng chung cho lưới và bảng thông tin dòng. */
export function CellView(props: { field: Field; value: CellValue | undefined; overdue?: boolean }) {
  const { t, locale } = useLocale()
  const { value, overdue } = props
  const field = shownAs(props.field)
  if (field.type === 'check') return <CheckMark on={value === true} />
  if (value === undefined || value === null) return null
  switch (field.type) {
    case 'number':
      return <span className="truncate tabular-nums">{formatNumber(Number(value), locale)}</span>
    case 'money':
      return (
        <span className="truncate tabular-nums">
          {formatMoney(Number(value), field.currency, locale)}
        </span>
      )
    case 'date':
      return (
        <span className={cx('truncate tabular-nums', overdue && 'text-danger')}>
          {formatDate(String(value))}
          {overdue && t('data.overdue')}
        </span>
      )
    case 'select': {
      const choice = field.choices.find(({ id }) => id === value)
      return choice ? <ChoiceChip choice={choice} /> : null
    }
    case 'person':
      return <PersonChip id={String(value)} />
    case 'link': {
      const links = linksOf(value)
      return (
        <span className="flex min-w-0 gap-1.5 overflow-hidden">
          {links.length > MAX_CHIPS && (
            <span className="shrink-0 text-[14px] text-muted tabular-nums">{links.length}</span>
          )}
          {links.slice(0, MAX_CHIPS).map(({ id, title }) => (
            <span
              key={id}
              className="max-w-full shrink-0 truncate rounded-lg border border-line bg-surface px-2 text-[14px]"
            >
              {title ?? t('data.hiddenRow')}
            </span>
          ))}
        </span>
      )
    }
    case 'location':
      return (
        <span className="flex min-w-0 items-center gap-1.5 tabular-nums">
          <span className="text-accent">
            <Icon name="map" size={16} />
          </span>
          <span className="truncate">{String(value)}</span>
        </span>
      )
    case 'file':
    case 'image':
    case 'images':
      return <FileStrip files={filesOf(value)} />
    default:
      return <span className="truncate">{String(value)}</span>
  }
}
