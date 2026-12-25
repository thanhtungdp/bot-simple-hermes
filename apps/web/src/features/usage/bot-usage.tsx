import type { UsageDetail } from '@simple/contracts'
import { cx, Spinner } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'
import { DayChart } from './day-chart'
import { compact, duration, type Measure, money, tokensOf } from './format'
import { ShareList } from './share-list'
import { usageApi } from './usage-api'
import { type Filters, START, UsageFilters } from './usage-filters'

function Tile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-2xl bg-row px-4 py-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
      {detail && <dd className="text-[13px] text-muted">{detail}</dd>}
    </div>
  )
}

function Detail({ usage, measure }: { usage: UsageDetail; measure: Measure }) {
  const { t, locale } = useLocale()
  const { total, days, people, models } = usage
  if (total.runs === 0) return <p className="text-muted">{t('usage.emptyBot')}</p>
  const short = (value: number) => compact(value, locale)
  return (
    <>
      <dl className="grid grid-cols-2 gap-2">
        <Tile
          label={t('usage.runs')}
          value={short(total.runs)}
          detail={total.failed > 0 ? t('usage.failed', { count: total.failed }) : undefined}
        />
        {total.averageSeconds !== null && (
          <Tile label={t('usage.speed')} value={duration(total.averageSeconds, locale)} />
        )}
        {total.counted > 0 && (
          <Tile
            label={t('usage.tokens')}
            value={short(tokensOf(total))}
            detail={[
              t('usage.tokenParts', {
                input: short(total.inputTokens),
                output: short(total.outputTokens),
              }),
              ...(total.cachedTokens > 0
                ? [t('usage.cached', { count: short(total.cachedTokens) })]
                : []),
            ].join(', ')}
          />
        )}
        {total.costUsd > 0 && (
          <Tile
            label={t('usage.cost')}
            value={money(total.costUsd, locale)}
            detail={t('usage.costHint')}
          />
        )}
      </dl>
      <DayChart days={days} measure={measure} />
      <div>
        <h4 className="px-2 pb-1 text-sm font-semibold">{t('usage.people')}</h4>
        <ShareList
          measure={measure}
          items={people.map((item) => ({
            ...item,
            key: item.userId ?? '',
            name: item.name ?? t('usage.unknownPerson'),
          }))}
        />
      </div>
      {total.counted > 0 && (
        <div>
          <h4 className="px-2 pb-1 text-sm font-semibold">{t('usage.models')}</h4>
          <ShareList
            measure={measure}
            items={models.map((item) => ({
              ...item,
              key: item.model ?? '',
              name: item.model ?? t('usage.unknownModel'),
            }))}
          />
        </div>
      )}
      <p className="text-[13px] text-muted">
        {total.counted < total.runs &&
          `${t('usage.partial', { counted: total.counted, runs: total.runs })} `}
        {t('usage.scope')}
      </p>
    </>
  )
}

/** Một bot đã làm bao nhiêu việc, tốn bao nhiêu token, cho ai. */
export function BotUsageView({ agentId, start = START }: { agentId: string; start?: Filters }) {
  const { t } = useLocale()
  const [filters, setFilters] = useState(start)
  const [usage, setUsage] = useState<UsageDetail>()
  const [error, setError] = useState<unknown>()
  const { days } = filters
  useEffect(() => {
    let current = true
    setError(undefined)
    usageApi.bot(agentId, days).then(
      (next) => current && setUsage(next),
      (failure) => current && setError(failure),
    )
    return () => {
      current = false
    }
  }, [agentId, days])
  // Đổi khoảng ngày thì giữ số cũ mờ đi cho tới khi có số mới, để trang không nhảy.
  const stale = usage && usage.days.length !== days
  return (
    <div className="flex flex-col gap-4">
      <UsageFilters value={filters} onChange={setFilters} />
      {error !== undefined && <p className="text-sm text-danger">{describeError(t, error)}</p>}
      {!usage && error === undefined && <Spinner />}
      {usage && (
        <div className={cx('flex flex-col gap-4', stale && 'opacity-50')}>
          <Detail usage={usage} measure={filters.measure} />
        </div>
      )}
    </div>
  )
}
