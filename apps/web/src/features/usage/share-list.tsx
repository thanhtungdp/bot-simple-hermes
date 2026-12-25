import type { UsageTotals } from '@simple/contracts'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'
import { compact, type Measure, measured, money, tokensOf } from './format'

export interface Share extends UsageTotals {
  key: string
  name: string
  face?: ReactNode
  onOpen?: () => void
}

/** Xếp từ nhiều tới ít, kèm vạch dài ngắn để so bằng mắt. */
export function ShareList({ items, measure }: { items: Share[]; measure: Measure }) {
  const { t, locale } = useLocale()
  const sorted = items.toSorted((a, b) => measured(b, measure) - measured(a, measure))
  const peak = Math.max(1, ...sorted.map((item) => measured(item, measure)))
  return (
    <ul className="flex flex-col gap-1">
      {sorted.map((item) => {
        const row = (
          <>
            {item.face}
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-semibold">{item.name}</span>
                <span className="shrink-0 text-[13px] text-muted">
                  {t('usage.runCount', { count: item.runs })}
                  {item.counted > 0 &&
                    `, ${t('usage.tokenCount', { count: compact(tokensOf(item), locale) })}`}
                  {item.costUsd > 0 && `, ${money(item.costUsd, locale)}`}
                </span>
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-secondary">
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${(measured(item, measure) / peak) * 100}%` }}
                />
              </span>
            </span>
          </>
        )
        const look = 'flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left'
        return (
          <li key={item.key}>
            {item.onOpen ? (
              <button
                type="button"
                aria-label={t('usage.openBot', { name: item.name })}
                onClick={item.onOpen}
                className={`${look} hover:bg-hover`}
              >
                {row}
              </button>
            ) : (
              <div className={look}>{row}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
