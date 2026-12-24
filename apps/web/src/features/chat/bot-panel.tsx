import type { Conversation, Run } from '@simple/contracts'
import { shortTime } from '@simple/i18n'
import { BotFace, cx, IconButton } from '@simple/ui-web'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { QuickActions } from '../room/quick-actions'
import { RoomSections } from '../room/room-sections'
import { Section } from '../room/section'
import { moodOf } from './bot-status'
import { activeRun } from './timeline'

const SHOWN = 20

function HistoryRow({ run }: { run: Run }) {
  const { t, locale } = useLocale()
  return (
    <li className="flex flex-col gap-0.5 rounded-2xl bg-row px-4 py-3">
      <span className="truncate font-semibold">{run.title}</span>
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
  if (!agent) return null
  const active = activeRun(runs)
  const recent = (runs ?? []).toReversed().slice(0, SHOWN)
  return (
    <aside
      aria-label={t('chat.info')}
      className="pane flex h-full w-full flex-col overflow-hidden border-line sm:border-l"
    >
      <header className="flex h-16 shrink-0 items-center justify-between pr-2 pl-5">
        <h2 className="font-bold">{t('chat.info')}</h2>
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="flex flex-col items-center gap-1 py-4 text-center">
          <BotFace color={agent.color} shape={agent.shape} mood={moodOf(active)} size={96} />
          <p className="mt-2 text-lg font-bold">{agent.name}</p>
          <p className="text-muted">{agent.role}</p>
          <p className="mt-1 rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-accent">
            {t(active ? `run.${active.status}` : 'run.idle')}
          </p>
        </div>
        <QuickActions conversation={conversation} />
        <Section title={t('run.history')} icon="retry" startOpen>
          {recent.length === 0 && <p className="text-muted">{t('run.noHistory')}</p>}
          <ul className="flex flex-col gap-2">
            {recent.map((run) => (
              <HistoryRow key={run.id} run={run} />
            ))}
          </ul>
        </Section>
        <RoomSections conversation={conversation} />
      </div>
    </aside>
  )
}
