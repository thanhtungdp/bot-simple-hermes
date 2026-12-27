import { amountText, bucketText, changeOf, currencyIn, rowValueText } from '@simple/chat-core'
import type { WidgetConfig, WidgetData } from '@simple/contracts'
import { formatNumber, withSymbol } from '@simple/contracts/table-values'
import { cx, Icon } from '@simple/ui-web'
import { Link } from 'react-router'
import { useLocale } from '../../../app/locale'
import { TimeChart } from './time-chart'

type Props = { widget: WidgetConfig; data: WidgetData }

const Nothing = () => {
  const { t } = useLocale()
  return <p className="py-6 text-center text-muted">{t('dash.none')}</p>
}

function BigNumber({ data }: Props) {
  const { t, locale } = useLocale()
  const { value, previous, from } = data
  const currency = currencyIn(data)
  const change = changeOf(value, previous)
  const full = value === null ? undefined : amountText(value, currency, locale)
  return (
    <>
      <p
        title={value === null ? undefined : formatNumber(value, locale)}
        className="truncate text-[26px] leading-tight font-bold @max-[180px]:text-[21px]"
      >
        {full ?? '–'}
      </p>
      <p className="mt-1 flex min-h-5 items-center gap-1 text-[13px] text-muted">
        {!from && t('dash.now')}
        {change && (
          <span
            title={
              previous === null
                ? undefined
                : t('dash.before', { value: amountText(previous, currency, locale) })
            }
            className="flex min-w-0 items-center gap-1"
          >
            {change.way !== 'same' && (
              <Icon name={change.way === 'up' ? 'chevronUp' : 'chevronDown'} size={14} />
            )}
            <span>
              {change.times
                ? t('dash.times', { count: change.times })
                : t(`dash.${change.way}`, {
                    percent: `${formatNumber(change.percent, locale)}%`,
                  })}
            </span>
          </span>
        )}
      </p>
    </>
  )
}

function Bars({ data }: Props) {
  const { t, locale } = useLocale()
  const { points, rest } = data
  const currency = currencyIn(data)
  if (points.length === 0) return <Nothing />
  const top = Math.max(...points.map(({ value }) => value ?? 0))
  return (
    <>
      <ul className="flex flex-col gap-3">
        {points.map(({ key, label, value }) => (
          <li key={key ?? ''}>
            <div className="mb-1 flex items-baseline gap-3">
              <span title={label} className={cx('min-w-0 flex-1 truncate', !label && 'text-muted')}>
                {label || t('dash.blank')}
              </span>
              <span className="font-semibold tabular-nums">
                {value === null ? '–' : amountText(value, currency, locale)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-r-full bg-accent/12">
              <div
                className="h-full rounded-r-full bg-accent transition-[width]"
                style={{ width: `${top > 0 ? Math.max(0, ((value ?? 0) / top) * 100) : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <p className="mt-3 text-[13px] text-muted">
          {t('dash.rest', { count: formatNumber(rest, locale) })}
        </p>
      )}
    </>
  )
}

function TopRows({ widget, data }: Props) {
  const { locale } = useLocale()
  if (data.rows.length === 0) return <Nothing />
  return (
    <ul className="-mx-2">
      {data.rows.map(({ id, title, value }) => (
        <li key={id}>
          <Link
            to={`/data/${widget.tableId}/r/${id}`}
            className="flex min-h-10 items-center gap-3 rounded-xl px-2 hover:bg-hover"
          >
            <span title={title} className="min-w-0 flex-1 truncate">
              {title || '–'}
            </span>
            <span className="max-w-1/2 truncate font-semibold tabular-nums">
              {rowValueText(value, currencyIn(data), locale)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Các con số của biểu đồ viết thành bảng, để đọc và chép. */
export function PointTable({ data }: { data: WidgetData }) {
  const { t, locale } = useLocale()
  const { points, unit } = data
  const currency = currencyIn(data)
  return (
    <div className="max-h-72 overflow-y-auto">
      <table className="w-full text-left">
        <tbody>
          {points.map(({ key, label, value, count }) => (
            <tr key={key ?? ''} className="border-b border-line last:border-0">
              <th scope="row" className="py-1.5 pr-3 font-normal">
                {unit ? bucketText(key ?? '', unit, t) : label || t('dash.blank')}
              </th>
              <td className="py-1.5 pr-3 text-right text-muted tabular-nums">
                {t('dash.rows', { count: formatNumber(count, locale) })}
              </td>
              <td className="py-1.5 text-right font-semibold tabular-nums">
                {value === null ? '–' : withSymbol(formatNumber(value, locale), currency, locale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Phần ruột của một ô, dùng cho trang tổng quan và cho phần xem trước lúc sửa. */
export function WidgetBody({ widget, data, asTable }: Props & { asTable?: boolean }) {
  if (asTable && data.points.length > 0) return <PointTable data={data} />
  if (widget.type === 'bar') return <Bars widget={widget} data={data} />
  if (widget.type === 'list') return <TopRows widget={widget} data={data} />
  if (widget.type === 'number') return <BigNumber widget={widget} data={data} />
  if (data.points.every(({ count }) => count === 0)) return <Nothing />
  return <TimeChart data={data} name={widget.name} />
}
