import { describeError } from '@simple/chat-core'
import type { Period, Widget } from '@simple/contracts'
import { cx, IconButton, Spinner } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { useFigures } from './use-widgets'
import { WidgetBody } from './widget-body'

export function WidgetCard(props: {
  widget: Widget
  period: Period
  stamp: number
  asTable: boolean
  /** Con số lẻ cuối hàng: trên màn hình hẹp thì rộng hết hàng, không để trống nửa bên. */
  alone: boolean
  onMore: (button: HTMLElement) => void
}) {
  const { t } = useLocale()
  const { widget, period, stamp, asTable, alone, onMore } = props
  const { data, error, stale } = useFigures(widget, period, stamp)
  const small = widget.type === 'number'
  return (
    <article
      data-widget={widget.id}
      aria-label={widget.name}
      aria-busy={stale || !data}
      className={cx(
        'group @container flex min-w-0 flex-col rounded-2xl border border-line bg-card p-4',
        !small && 'col-span-2',
        alone && 'col-span-2 @3xl:col-span-1',
      )}
    >
      <header className="mb-1.5 flex items-start gap-1">
        <h2
          title={widget.name}
          className={cx(
            'min-w-0 flex-1',
            small ? 'line-clamp-2 text-[14px] text-muted' : 'truncate pb-2 font-semibold',
          )}
        >
          {widget.name}
        </h2>
        <IconButton
          icon="more"
          label={t('data.moreFor', { name: widget.name })}
          onClick={(event) => onMore(event.currentTarget)}
          className="-mt-2 -mr-2 size-9 shrink-0 text-muted"
        />
      </header>
      {data ? (
        // Đang tính kỳ khác thì giữ hình cũ mờ đi, trang không bị nhảy.
        <div
          className={cx(
            'flex flex-col transition-opacity',
            small ? 'mt-auto' : 'flex-1',
            stale && 'opacity-50',
          )}
        >
          <WidgetBody widget={widget} data={data} asTable={asTable} />
        </div>
      ) : error ? (
        <p className="text-[14px] text-danger">{describeError(t, error)}</p>
      ) : (
        <span className={cx('grid place-items-center text-accent', small ? 'h-14' : 'h-52')}>
          <Spinner />
        </span>
      )}
    </article>
  )
}
