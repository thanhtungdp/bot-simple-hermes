import { amountText, bucketText, currencyIn, shortNumber, ticksOf } from '@simple/chat-core'
import type { WidgetData } from '@simple/contracts'
import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useSize } from './use-size'

const TOP = 10
const BOTTOM = 24
/** Chừa chỗ cho nửa cái nhãn cuối cùng. */
const RIGHT = 12
const MAX_BAR = 24
/** Nhiều khoảng hơn mức này thì vẽ đường, vì cột sẽ quá mảnh. */
const MAX_COLUMNS = 31
const LABEL = 46

/** Cột bo góc ở đầu số liệu, vuông ở chân. Số âm thì cột đi xuống. */
function columnPath(x: number, width: number, from: number, to: number) {
  const radius = Math.min(4, width / 2, Math.abs(from - to))
  const way = to < from ? 1 : -1
  return `M${x},${from}V${to + radius * way}Q${x},${to} ${x + radius},${to}H${x + width - radius}Q${x + width},${to} ${x + width},${to + radius * way}V${from}Z`
}

/** Số liệu theo thời gian: ít khoảng thì vẽ cột, nhiều khoảng thì vẽ đường. */
export function TimeChart({ data, name }: { data: WidgetData; name: string }) {
  const { t, locale } = useLocale()
  const { ref, width, height } = useSize()
  const [active, setActive] = useState<number>()
  const { points, money } = data
  const unit = data.unit ?? 'day'
  const ticks = ticksOf(points.map(({ value }) => value))
  const low = ticks[0] ?? 0
  const high = ticks.at(-1) ?? 1
  const labels = ticks.map((tick) => shortNumber(tick, locale))
  const left = Math.max(...labels.map((label) => label.length)) * 8 + 12
  const tall = height - TOP - BOTTOM
  const plot = Math.max(0, width - left - RIGHT)
  const band = plot / Math.max(1, points.length)
  const y = (value: number) => TOP + tall * (1 - (value - low) / (high - low))
  const middle = (index: number) => left + band * (index + 0.5)
  const columns = points.length <= MAX_COLUMNS
  const bar = Math.min(MAX_BAR, Math.max(2, band * 0.7))
  const every = Math.max(1, Math.ceil(LABEL / band))

  const segments: string[] = []
  let open = false
  for (const [index, { value }] of points.entries()) {
    if (value !== null) segments.push(`${open ? 'L' : 'M'}${middle(index)},${y(value)}`)
    open = value !== null
  }
  const line = segments.join('')
  const whole = points.every(({ value }) => value !== null)
  const wash = `${line}L${middle(points.length - 1)},${y(0)}L${middle(0)},${y(0)}Z`

  const follow = (event: PointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left
    setActive(Math.min(points.length - 1, Math.max(0, Math.floor(x / band))))
  }
  const step = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!by) return
    event.preventDefault()
    const next = (active ?? (by > 0 ? -1 : points.length)) + by
    setActive(Math.min(points.length - 1, Math.max(0, next)))
  }
  const point = active === undefined ? undefined : points[active]
  const text = (value: number | null) =>
    value === null ? '–' : amountText(value, currencyIn(data), locale)
  return (
    <div ref={ref} className="relative min-h-52 flex-1">
      {width > 0 && (
        <svg
          role="img"
          aria-label={
            point ? `${bucketText(point.key ?? '', unit, t)}: ${text(point.value)}` : name
          }
          // biome-ignore lint/a11y/noNoninteractiveTabindex: phím mũi tên đi qua từng khoảng
          tabIndex={0}
          width={width}
          height={height}
          onPointerMove={follow}
          onPointerDown={follow}
          onPointerLeave={() => setActive(undefined)}
          onBlur={() => setActive(undefined)}
          onKeyDown={step}
          className="absolute inset-0 touch-pan-y rounded-lg"
        >
          {ticks.map((tick, index) => (
            <g key={tick}>
              <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-line" />
              <text
                x={left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                className="fill-muted text-[12px] tabular-nums"
              >
                {labels[index]}
              </text>
            </g>
          ))}
          {point && active !== undefined && !columns && (
            <line
              x1={middle(active)}
              x2={middle(active)}
              y1={TOP}
              y2={TOP + tall}
              className="stroke-muted"
            />
          )}
          {columns ? (
            points.map(({ key, value }, index) =>
              value ? (
                <path
                  key={key}
                  d={columnPath(middle(index) - bar / 2, bar, y(0), y(value))}
                  className="fill-accent transition-opacity"
                  opacity={active === undefined || active === index ? 1 : 0.45}
                />
              ) : null,
            )
          ) : (
            <>
              {whole && <path d={wash} className="fill-accent" opacity={0.1} />}
              <path
                d={line}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="stroke-accent"
              />
              {active !== undefined && typeof point?.value === 'number' && (
                <circle
                  cx={middle(active)}
                  cy={y(point.value)}
                  r={5}
                  strokeWidth={2}
                  className="fill-accent stroke-surface"
                />
              )}
            </>
          )}
          {points.map(({ key }, index) =>
            key && (points.length - 1 - index) % every === 0 ? (
              <text
                key={key}
                x={middle(index)}
                y={height - 6}
                textAnchor="middle"
                className="fill-muted text-[12px] tabular-nums"
              >
                {bucketText(key, unit, t, true)}
              </text>
            ) : null,
          )}
        </svg>
      )}
      {point && active !== undefined && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 z-10 rounded-xl border border-line bg-surface px-3 py-1.5 whitespace-nowrap shadow-pop"
          style={
            middle(active) > width / 2
              ? { right: width - middle(active) + bar / 2 + 8 }
              : { left: middle(active) + bar / 2 + 8 }
          }
        >
          <p className="font-semibold">{text(point.value)}</p>
          <p className="text-[13px] text-muted">
            {bucketText(point.key ?? '', unit, t)}
            {money && `, ${t('dash.rows', { count: point.count })}`}
          </p>
        </div>
      )}
    </div>
  )
}
