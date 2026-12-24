import type { Conversation, Run } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { BotFace, cx, IconButton } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { moodOf } from './bot-status'
import { activeRun } from './timeline'

const SHOWN = 20

function HistoryRow({ run, title }: { run: Run; title: string }) {
  const { t, locale } = useLocale()
  return (
    <li className="flex flex-col gap-0.5 rounded-2xl bg-field px-4 py-3">
      <span className="truncate font-semibold">{title}</span>
      <span className="flex justify-between text-sm text-muted">
        <span className={cx(run.status === 'failed' && 'text-danger')}>
          {t(`run.${run.status}`)}
        </span>
        <time dateTime={run.createdAt}>{shortTime(run.createdAt, locale)}</time>
      </span>
    </li>
  )
}

export function BotPanel({
  conversation,
  onClose,
}: {
  conversation: Conversation
  onClose: () => void
}) {
  const { t } = useLocale()
  const { id, agent } = conversation
  const runs = useChat((state) => state.runs[id])
  const messages = useChat((state) => state.messages[id])
  if (!agent) return null
  const active = activeRun(runs)
  const recent = (runs ?? []).toReversed().slice(0, SHOWN)
  return (
    <aside
      aria-label={t('chat.info')}
      className="flex h-full w-full flex-col border-line bg-surface sm:border-l"
    >
      <header className="flex h-16 shrink-0 items-center justify-between pr-2 pl-5">
        <h2 className="font-bold">{t('chat.info')}</h2>
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="flex flex-col items-center gap-1 py-4 text-center">
          <BotFace color={agent.color} shape={agent.shape} mood={moodOf(active)} size={96} />
          <p className="mt-2 text-lg font-bold">{agent.name}</p>
          <p className="text-muted">{agent.role}</p>
          <p className="mt-1 rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-accent">
            {t(active ? `run.${active.status}` : 'run.idle')}
          </p>
        </div>
        <h3 className="mt-4 mb-2 font-semibold">{t('run.history')}</h3>
        {recent.length === 0 && <p className="text-muted">{t('run.noHistory')}</p>}
        <ul className="flex flex-col gap-2">
          {recent.map((run) => (
            <HistoryRow
              key={run.id}
              run={run}
              title={messages?.find((m) => m.id === run.triggerMessageId)?.text ?? agent.name}
            />
          ))}
        </ul>
      </div>
    </aside>
  )
}
