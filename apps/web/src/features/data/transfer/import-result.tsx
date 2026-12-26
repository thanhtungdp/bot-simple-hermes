import type { ImportProgress } from '@simple/chat-core'
import { formatNumber } from '@simple/contracts/table-values'
import { Icon } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'

/** Thanh tiến độ khi đang gửi, rồi kết quả kèm các ô không đọc được. */
export function ImportResult(props: { progress: ImportProgress; total: number; done: boolean }) {
  const { t, locale } = useLocale()
  const { progress, total, done } = props
  const count = (value: number) => formatNumber(value, locale)
  const part = total === 0 ? 1 : progress.sent / total
  return (
    <div className="flex flex-col gap-4">
      {done ? (
        <p className="flex items-center gap-2 font-semibold">
          <span className="text-accent">
            <Icon name="check" />
          </span>
          {t('data.importDone', {
            created: count(progress.created),
            updated: count(progress.updated),
          })}
        </p>
      ) : (
        <>
          <p className="tabular-nums">
            {t('data.importSent', { sent: count(progress.sent), total: count(total) })}
          </p>
          <div
            role="progressbar"
            aria-label={t('data.import')}
            aria-valuenow={Math.round(part * 100)}
            className="h-2 overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full origin-left rounded-full bg-accent transition-transform duration-300"
              style={{ transform: `scaleX(${part})` }}
            />
          </div>
        </>
      )}
      {progress.skipped > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold">
            {t('data.importIssues', { count: count(progress.skipped) })}
          </h3>
          <ul className="max-h-64 overflow-y-auto rounded-2xl bg-row px-4 py-2 text-[14px]">
            {progress.issues.map(({ line, field, message }) => (
              <li key={`${line}${field}`} className="py-1">
                <span className="font-semibold">
                  {t('data.importIssueAt', { line: count(line), field })}
                </span>{' '}
                <span className="text-muted">{message}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
