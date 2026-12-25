import type { UsageDetail } from '@simple/contracts'
import { cx } from '@simple/ui-web'
import { type PointerEvent, useState } from 'react'
import { useLocale } from '../../app/locale'
import { compact, dayName, type Measure, measured, tokensOf } from './format'

type Day = UsageDetail['days'][number]

/** Cột theo ngày, một màu. Rê chuột hoặc chạm vào cột để đọc số của ngày đó ở dòng phía trên. */
export function DayChart({ days, measure }: { days: Day[]; measure: Measure }) {
  const { t, locale } = useLocale()
  const [picked, setPicked] = useState<number>()
  const peak = Math.max(1, ...days.map((day) => measured(day, measure)))
  const shown = picked === undefined ? undefined : days[picked]
  const [first, last] = [days[0], days.at(-1)]

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const index = Math.floor(((event.clientX - left) / width) * days.length)
    setPicked(Math.min(days.length - 1, Math.max(0, index)))
  }
  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex min-h-5 justify-between gap-3 text-[13px]">
        <span className="font-semibold">
          {shown ? dayName(shown.day, locale) : t('usage.byDay')}
        </span>
        {shown && (
          <span className="text-right">
            {t('usage.runCount', { count: shown.runs })}
            {shown.failed > 0 && `, ${t('usage.failed', { count: shown.failed })}`}
            {`, ${t('usage.tokenCount', { count: compact(tokensOf(shown), locale) })}`}
          </span>
        )}
      </figcaption>
      <div
        aria-hidden="true"
        className="relative flex h-36 touch-pan-y items-end border-line border-b"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setPicked(undefined)}
      >
        <span className="pointer-events-none absolute inset-x-0 top-0 border-line border-t border-dashed" />
        <span className="pointer-events-none absolute top-1 left-0 rounded bg-surface px-1 text-[11px] text-muted">
          {compact(peak, locale)}
        </span>
        {days.map((day, index) => {
          const value = measured(day, measure)
          return (
            <span
              key={day.day}
              className={cx(
                'flex h-full min-w-0 flex-1 items-end justify-center px-px',
                index === picked && 'bg-hover',
              )}
            >
              <span
                className="w-full max-w-6 rounded-t-[4px] bg-accent"
                // Ngày có việc luôn thấy được, dù rất ít so với ngày cao nhất.
                style={{ height: value ? `max(3px, ${(value / peak) * 100}%)` : 0 }}
              />
            </span>
          )
        })}
      </div>
      <div aria-hidden="true" className="flex justify-between text-[11px] text-muted">
        <span>{first && dayName(first.day, locale)}</span>
        <span>{last && dayName(last.day, locale)}</span>
      </div>
      <table className="sr-only">
        <caption>{t('usage.byDay')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('usage.day')}</th>
            <th scope="col">{t('usage.runs')}</th>
            <th scope="col">{t('usage.tokens')}</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.day}>
              <th scope="row">{day.day}</th>
              <td>{day.runs}</td>
              <td>{tokensOf(day)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
