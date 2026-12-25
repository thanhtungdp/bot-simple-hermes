import { activeRun } from '@simple/chat-core'
import { cx, Icon, Spinner } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { recentSteps } from './step-words'

/** Bot đang làm gì, tóm gọn vài dòng. Việc xong thì mờ đi, việc đang làm nằm dưới cùng. */
export function CallSteps({
  conversationId,
  topicId,
}: {
  conversationId: string
  topicId: string | null
}) {
  const { t } = useLocale()
  const run = useChat((state) => activeRun(state.runs[conversationId], topicId))
  const writing = useChat((state) => Boolean(run && state.live[run.id]?.text))
  const rows = recentSteps(run?.steps ?? [])
  const busy = rows.some(({ status }) => status === 'running')
  const now = () => {
    if (!run) return t('call.doHear')
    if (writing) return t('call.doAnswer')
    return t(rows.length > 0 ? 'call.doNext' : 'call.doThink')
  }
  return (
    <ul className="flex max-w-full flex-col gap-1.5 text-[14px]">
      {rows.map(({ id, key, icon, detail, status }) => (
        <li
          key={id}
          className={cx(
            'flex animate-pop items-center gap-2 transition-opacity duration-300',
            status === 'running' ? 'font-semibold' : 'opacity-60',
          )}
        >
          <span className={cx('shrink-0', status === 'failed' ? 'text-danger' : 'text-accent')}>
            {status === 'running' ? (
              <Spinner size={16} />
            ) : (
              <Icon name={status === 'done' ? icon : 'alert'} size={16} />
            )}
          </span>
          <span className="truncate">
            {t(key)}
            {detail && `: ${detail}`}
          </span>
        </li>
      ))}
      {!busy && (
        <li key={now()} className="flex animate-pop items-center gap-2 font-semibold">
          <span className="grid w-4 shrink-0 grid-cols-3 gap-0.5 text-accent" aria-hidden="true">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-1 animate-dot rounded-full bg-current"
                style={{ animationDelay: `${dot * 0.15}s` }}
              />
            ))}
          </span>
          {now()}
        </li>
      )}
    </ul>
  )
}
