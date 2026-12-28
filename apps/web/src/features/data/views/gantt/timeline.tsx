import { dayTicks, type GanttScale, type GanttTick, monthTicks } from '@simple/chat-core'
import { cx } from '@simple/ui-web'
import { memo } from 'react'
import { useLocale } from '../../../../app/locale'
import { HEAD } from '../../grid/geometry'

const WEEK = 7

/** Hai hàng mốc của từng mức: hàng trên lớn, hàng dưới nhỏ. */
function ticksOf(scale: GanttScale, from: number, to: number): [GanttTick[], GanttTick[]] {
  if (scale === 'day') return [monthTicks(from, to, 1), dayTicks(from, to, 1)]
  if (scale === 'week') return [monthTicks(from, to, 1), dayTicks(from, to, 7)]
  if (scale === 'month') return [monthTicks(from, to, 12), monthTicks(from, to, 1)]
  return [monthTicks(from, to, 12), monthTicks(from, to, 3)]
}

function useWords(scale: GanttScale) {
  const { locale } = useLocale()
  const write = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
      ...options,
      timeZone: 'UTC',
    })
  const quarter = (iso: string) => `Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}`
  return {
    big: (iso: string) =>
      scale === 'month' || scale === 'quarter'
        ? iso.slice(0, 4)
        : write(iso, { month: 'long', year: 'numeric' }),
    small: (iso: string) =>
      scale === 'quarter'
        ? quarter(iso)
        : scale === 'month'
          ? write(iso, { month: 'short' })
          : String(Number(iso.slice(8))),
  }
}

/** Mốc thời gian ở đầu khung, chỉ vẽ đoạn đang nhìn thấy. */
export const TimelineHead = memo(function TimelineHead(props: {
  scale: GanttScale
  first: number
  perDay: number
  from: number
  to: number
  today: number
}) {
  const { scale, first, perDay, from, to, today } = props
  const [big, small] = ticksOf(scale, from, to)
  const words = useWords(scale)
  const place = ({ day, days }: GanttTick) => ({
    left: (day - first) * perDay,
    width: days * perDay,
  })
  return (
    <div className="relative shrink-0 border-b border-line solid-row" style={{ height: HEAD }}>
      {big.map((tick) => (
        <div
          key={tick.day}
          style={place(tick)}
          className="absolute top-0 h-1/2 border-l border-line"
        >
          <span className="sticky left-(--pane) inline-block px-2 text-[12px] leading-[22px] font-bold whitespace-nowrap first-letter:uppercase">
            {words.big(tick.iso)}
          </span>
        </div>
      ))}
      {small.map((tick) => (
        <div
          key={tick.day}
          style={place(tick)}
          className={cx(
            'absolute bottom-0 grid h-1/2 items-center border-l border-line text-[12px] whitespace-nowrap text-muted tabular-nums',
            // Mốc của tuần là ngày đầu tuần nên chữ đứng sát vạch.
            scale === 'week' ? 'justify-start pl-1' : 'justify-center',
          )}
        >
          <span
            className={cx(
              scale === 'day' &&
                tick.day === today &&
                'grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 font-bold text-on-accent',
            )}
          >
            {words.small(tick.iso)}
          </span>
        </div>
      ))}
    </div>
  )
})

/** Nền của dòng thời gian: cuối tuần, vạch mốc và hôm nay. */
export const TimelineGround = memo(function TimelineGround(props: {
  scale: GanttScale
  first: number
  perDay: number
  from: number
  to: number
  today: number
}) {
  const { scale, first, perDay, from, to, today } = props
  const [, small] = ticksOf(scale, from, to)
  const showsDays = scale === 'day' || scale === 'week'
  const at = (day: number) => (day - first) * perDay
  return (
    <div className="pointer-events-none absolute inset-0">
      {showsDays &&
        dayTicks(from, to, WEEK).map(({ day }) => (
          <span
            key={`cn${day}`}
            style={{ left: at(day + 5), width: 2 * perDay }}
            className="absolute inset-y-0 bg-row"
          />
        ))}
      {small.map(({ day }) => (
        <span
          key={day}
          style={{ left: at(day) }}
          className={cx('absolute inset-y-0 w-px bg-line', scale === 'day' && 'opacity-50')}
        />
      ))}
      <span
        style={{ left: at(today) + perDay / 2 - 1 }}
        className="absolute inset-y-0 w-0.5 bg-accent/60"
      />
    </div>
  )
})
