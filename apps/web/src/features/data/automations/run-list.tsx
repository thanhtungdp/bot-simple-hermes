import { dataApi } from '@simple/chat-core'
import type { AutomationRun } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import { cx, Icon, type IconName, Spinner } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'

const ICONS: Record<AutomationRun['status'], IconName> = {
  pending: 'clock',
  done: 'check',
  skipped: 'pause',
  failed: 'alert',
}
/** Chạy thử xong trong một hai giây, nên hỏi lại khi còn lượt đang chờ. */
const AGAIN_MS = 1_500

export function RunLine({ run }: { run: AutomationRun }) {
  const { t, locale } = useLocale()
  const at = new Date(run.createdAt).toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const failed = run.status === 'failed'
  return (
    <p
      className={cx('flex items-start gap-1.5 text-[13px]', failed ? 'text-danger' : 'text-muted')}
    >
      <span className="mt-0.5">
        <Icon name={ICONS[run.status]} size={14} />
      </span>
      <span className="min-w-0 flex-1">
        {run.test && `${t('automation.run.test')}. `}
        {run.error ?? t(`automation.run.${run.status}` as MessageKey, { count: run.count })}
      </span>
      <time dateTime={run.createdAt} className="shrink-0 tabular-nums">
        {at}
      </time>
    </p>
  )
}

export function RunList({ id, stamp }: { id: string; stamp: number }) {
  const { t } = useLocale()
  const [runs, setRuns] = useState<AutomationRun[]>()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let alive = true
    const load = async () => {
      const { items } = await dataApi.automationRuns(id)
      if (!alive) return
      setRuns(items)
      if (items.some(({ status }) => status === 'pending')) timer = setTimeout(read, AGAIN_MS)
    }
    const read = () => void load().catch(() => alive && setRuns((now) => now ?? []))
    read()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [id, stamp])
  return (
    <section>
      <h3 className="mb-2 font-semibold">{t('automation.runs')}</h3>
      {!runs && <Spinner />}
      {runs?.length === 0 && <p className="text-[14px] text-muted">{t('automation.noRuns')}</p>}
      <div className="flex flex-col gap-2">
        {runs?.map((run) => (
          <RunLine key={run.id} run={run} />
        ))}
      </div>
    </section>
  )
}
