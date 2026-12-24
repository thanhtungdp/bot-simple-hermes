import type { Conversation, Run } from '@simple/contracts'
import { clockTime, dayLabel } from '@simple/i18n'
import { Button, Icon, toast } from '@simple/ui-web'
import { memo } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import type { PendingMessage } from '../../store/chat-store'
import { MessageFiles, PendingFiles } from '../files/message-files'
import { ApprovalCard } from './approval-card'
import { moodOf } from './bot-status'
import { BotText } from './bot-text'
import { MyRow, TheirRow } from './bubble'
import { RunSteps } from './run-steps'
import type { TimelineItem } from './timeline'

type AgentLook = Conversation['agent']

function Time({ at }: { at: string }) {
  const { locale } = useLocale()
  return (
    <time dateTime={at} className="float-right mt-1.5 ml-3 text-[11px] opacity-65">
      {clockTime(at, locale)}
    </time>
  )
}

function RunRow({ run, agent }: { run: Run; agent: AgentLook }) {
  const { t } = useLocale()
  const engine = useEngine()
  const live = useChat((state) => state.live[run.id])
  const act = async (task: Promise<Run>) => {
    try {
      engine.receiveRun(await task)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const ended = run.status === 'failed' || run.status === 'stopped'
  const failed = run.status === 'failed'
  return (
    <TheirRow
      agent={agent}
      name={agent?.name ?? ''}
      mood={moodOf(run, Boolean(live?.text))}
      showFace
    >
      <p
        role="status"
        className={failed ? 'flex items-center gap-1.5 font-semibold text-danger' : 'font-semibold'}
      >
        {failed && <Icon name="alert" size={16} />}
        {t(`run.${run.status}`)}
        {!ended && run.status !== 'waiting' && <Dots />}
      </p>
      {run.error && <p className="text-sm">{run.error}</p>}
      <RunSteps steps={run.steps} startOpen={!ended} />
      {live?.text && (
        <div className="mt-1 border-t border-line pt-2">
          <BotText text={live.start > 0 ? `… ${live.text}` : live.text} />
        </div>
      )}
      {run.approval && <ApprovalCard key={run.approval.id} approval={run.approval} />}
      <div className="mt-2">
        {ended ? (
          <Button variant="secondary" icon="retry" onClick={() => act(api.retryRun(run.id))}>
            {t('run.retry')}
          </Button>
        ) : (
          <Button variant="secondary" icon="stop" onClick={() => act(api.stopRun(run.id))}>
            {t('run.stop')}
          </Button>
        )}
      </div>
    </TheirRow>
  )
}

function Dots() {
  return (
    <span aria-hidden="true" className="ml-1.5 inline-flex gap-0.5">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="size-1.5 animate-dot rounded-full bg-accent"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  )
}

function PendingRow({ message }: { message: PendingMessage }) {
  const { t } = useLocale()
  const engine = useEngine()
  const online = useChat((state) => state.link === 'online')
  const state = message.state === 'waiting' && online ? 'sending' : message.state
  return (
    <MyRow
      faded={state !== 'failed'}
      footer={
        <span className="flex items-center gap-1 pt-1 text-[12px] text-muted">
          {state === 'failed' ? (
            <>
              <span className="font-semibold text-danger">
                {message.reason || t('message.failed')}
              </span>
              <Button variant="quiet" onClick={() => engine.retry(message.clientId)}>
                {t('common.retry')}
              </Button>
              <Button variant="quiet" onClick={() => engine.discard(message.clientId)}>
                {t('common.delete')}
              </Button>
            </>
          ) : (
            <>
              <Icon name="clock" size={12} />
              {t(`message.${state}`)}
            </>
          )}
        </span>
      }
    >
      {message.files.length > 0 && <PendingFiles files={message.files} />}
      {message.text}
    </MyRow>
  )
}

export const TimelineRow = memo(function TimelineRow({
  item,
  agent,
}: {
  item: TimelineItem
  agent: AgentLook
}) {
  const { locale } = useLocale()
  const me = useMe()
  if (item.type === 'day') {
    return (
      <p className="py-2 text-center text-[12px] font-semibold text-muted">
        <time dateTime={item.at}>{dayLabel(item.at, locale)}</time>
      </p>
    )
  }
  if (item.type === 'run') return <RunRow run={item.run} agent={agent} />
  if (item.type === 'pending') return <PendingRow message={item.message} />

  const { message, run, first } = item
  if (message.sender.id === me.id) {
    return (
      <MyRow>
        {message.files.length > 0 && <MessageFiles files={message.files} mine />}
        {message.text}
        <Time at={message.createdAt} />
      </MyRow>
    )
  }
  const isAgent = message.sender.kind === 'agent'
  return (
    <TheirRow
      agent={isAgent ? agent : null}
      name={message.sender.name}
      showFace={first}
      mood="idle"
    >
      {run && <RunSteps steps={run.steps} startOpen={false} />}
      {isAgent ? (
        <BotText text={message.text} />
      ) : (
        <span className="whitespace-pre-wrap">{message.text}</span>
      )}
      {message.files.length > 0 && (
        <div className={message.text ? 'mt-2' : undefined}>
          <MessageFiles files={message.files} mine={false} />
        </div>
      )}
      <Time at={message.createdAt} />
    </TheirRow>
  )
}, sameRow)

/** Danh sách được dựng lại mỗi khi có tin mới, nên so nội dung thay vì so đối tượng bọc ngoài. */
function sameRow(
  before: { item: TimelineItem; agent: AgentLook },
  after: { item: TimelineItem; agent: AgentLook },
): boolean {
  const [a, b] = [before.item, after.item]
  if (before.agent !== after.agent || a.key !== b.key) return false
  if (a.type === 'message' && b.type === 'message') {
    return a.message === b.message && a.run === b.run && a.first === b.first
  }
  if (a.type === 'run' && b.type === 'run') return a.run === b.run
  if (a.type === 'pending' && b.type === 'pending') return a.message === b.message
  return a.type === 'day' && b.type === 'day'
}
