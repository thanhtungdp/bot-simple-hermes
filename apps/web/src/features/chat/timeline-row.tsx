import {
  api,
  describeError,
  isAsking,
  moodOf,
  type PendingMessage,
  type TimelineItem,
} from '@simple/chat-core'
import type { AgentLook, Run } from '@simple/contracts'
import { clockTime, dayLabel } from '@simple/i18n'
import { Button, Icon, toast } from '@simple/ui-web'
import { memo, type ReactNode } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { MessageFiles, PendingFiles } from '../files/message-files'
import { Dots } from './activity-line'
import { ApprovalCard } from './approval-card'
import { BotText } from './bot-text'
import { MyRow, TheirRow } from './bubble'
import { MentionText } from './mention-text'
import { MessageGestures } from './message-gestures'
import { QuickReaction, ReactionChips } from './message-reactions'
import { PendingQuote, QuoteBlock } from './quote'
import { ReviewBar } from './review-bar'
import { RunSteps } from './run-steps'
import { ActivityRow, ThreadLink } from './thread-link'
import { Translation } from './translation'
import { useAgentLook } from './use-agent-look'

/** Tin của mình có thêm dấu đang gửi hoặc đã gửi, rộng y nhau nên lúc gửi xong không bị nhích chỗ. */
function Time(props: { at: string; spoken?: boolean | undefined; state?: 'clock' | 'check' }) {
  const { at, spoken, state } = props
  const { locale, t } = useLocale()
  return (
    <time dateTime={at} className="float-right mt-1.5 ml-3 text-[0.74em] opacity-65 select-none">
      {spoken && (
        <span
          role="img"
          aria-label={t('call.spoken')}
          title={t('call.spoken')}
          className="mr-1 inline-block align-[-2px]"
        >
          <Icon name="phone" size={12} />
        </span>
      )}
      {clockTime(at, locale)}
      {state && (
        <span
          role="img"
          aria-label={state === 'clock' ? t('message.sending') : undefined}
          aria-hidden={state === 'check'}
          title={t(state === 'clock' ? 'message.sending' : 'message.sent')}
          className="ml-1 inline-block align-[-2px]"
        >
          <Icon name={state} size={13} />
        </span>
      )}
    </time>
  )
}

function Erased() {
  return <em className="opacity-70">{useLocale().t('message.erased')}</em>
}

function RunRow({ run, agent }: { run: Run; agent: AgentLook | null }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const live = useChat((state) => state.live[run.id])
  const act = async (task: Promise<Run>) => {
    try {
      engine.receiveRun(await task)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  if (run.approval && isAsking(run)) {
    return (
      <TheirRow agent={agent} name={agent?.name ?? ''} mood="ask" showFace>
        <ApprovalCard run={run} approval={run.approval} />
      </TheirRow>
    )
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
      {run.error && <p className="text-[0.93em]">{run.error}</p>}
      <RunSteps steps={run.steps} startOpen={!ended} />
      {live?.text && (
        <div className="mt-1 border-t border-line pt-2">
          <BotText text={live.start > 0 ? `… ${live.text}` : live.text} />
        </div>
      )}
      {run.approval && <ApprovalCard key={run.approval.id} run={run} approval={run.approval} />}
      <div className="mt-2">
        {ended && run.requestedBy === me.id && (
          <Button variant="secondary" icon="retry" onClick={() => act(api.retryRun(run.id))}>
            {t('run.retry')}
          </Button>
        )}
        {!ended && (
          <Button variant="secondary" icon="stop" onClick={() => act(api.stopRun(run.id))}>
            {t('run.stop')}
          </Button>
        )}
      </div>
    </TheirRow>
  )
}

function PendingRow({ message }: { message: PendingMessage }) {
  const { t } = useLocale()
  const engine = useEngine()
  const failed = message.state === 'failed'
  return (
    <MyRow
      footer={
        failed && (
          <span className="flex items-center gap-1 pt-1 text-[12px]">
            <span className="font-semibold text-danger">
              {message.reason || t('message.failed')}
            </span>
            <Button
              variant="quiet"
              className="shrink-0"
              onClick={() => engine.outbox.retry(message.clientId)}
            >
              {t('common.retry')}
            </Button>
            <Button
              variant="quiet"
              className="shrink-0"
              onClick={() => engine.outbox.discard(message.clientId)}
            >
              {t('common.delete')}
            </Button>
          </span>
        )
      }
    >
      {message.replyTo && <PendingQuote quote={message.replyTo} />}
      {message.files.length > 0 && <PendingFiles files={message.files} />}
      {message.text}
      <Time at={message.createdAt} state="clock" />
    </MyRow>
  )
}

interface RowProps {
  item: TimelineItem
  conversationId: string
  showNames: boolean
  /** Ô nhập của nơi đang xem, theo `placeKey`. */
  draftKey: string
  /** Tin mới nhất của người khác, luôn hiện sẵn nút thả cảm xúc. */
  latest: boolean
  /** Tin mở được luồng trả lời riêng. */
  threads: boolean
}

function RunItem({ run }: { run: Run }) {
  return <RunRow run={run} agent={useAgentLook(run.conversationId, run.agentId)} />
}

function MessageRow({
  item,
  showNames,
  draftKey,
  latest,
  threads,
}: {
  item: Extract<TimelineItem, { type: 'message' }>
  showNames: boolean
  draftKey: string
  latest: boolean
  threads: boolean
}) {
  const me = useMe()
  const { message, run, first } = item
  const thread = threads ? item.thread : undefined
  const { sender, files, text } = message
  const agent = useAgentLook(message.conversationId, sender.kind === 'agent' ? sender.id : null)
  const reacted = (message.reactions ?? []).length > 0
  const quick = !message.erased && <QuickReaction message={message} always={latest} />
  const footer = (
    <>
      {reacted && <ReactionChips message={message} after={quick} />}
      {thread && <ThreadLink message={message} thread={thread} />}
    </>
  )
  const quote = message.replyTo && <QuoteBlock message={message} quote={message.replyTo} />
  const mine = sender.id === me.id
  const corner = !reacted && quick
  const row = (action: ReactNode) =>
    mine ? (
      <MyRow footer={footer} action={action} corner={corner}>
        {quote}
        {files.length > 0 && <MessageFiles files={files} mine />}
        {message.erased && <Erased />}
        <MentionText text={text} mentions={message.mentions} />
        <Translation message={message} />
        <Time at={message.createdAt} spoken={message.spoken} state="check" />
      </MyRow>
    ) : (
      <TheirRow
        agent={agent}
        name={sender.name}
        senderId={sender.kind === 'user' ? sender.id : null}
        showFace={first}
        showName={showNames}
        mood="idle"
        footer={footer}
        action={action}
        corner={corner}
      >
        {quote}
        {run && <RunSteps steps={run.steps} startOpen={false} />}
        {message.erased && <Erased />}
        {sender.kind === 'agent' ? (
          <BotText text={text} />
        ) : (
          <span className="whitespace-pre-wrap">
            <MentionText text={text} mentions={message.mentions} />
          </span>
        )}
        <Translation message={message} />
        {files.length > 0 && (
          <div className={text ? 'mt-2' : undefined}>
            <MessageFiles files={files} mine={false} />
          </div>
        )}
        <ReviewBar message={message} />
        <Time at={message.createdAt} spoken={message.spoken} />
      </TheirRow>
    )
  if (message.erased) return row(null)
  return (
    <MessageGestures message={message} mine={mine} canThread={Boolean(thread)} draftKey={draftKey}>
      {row}
    </MessageGestures>
  )
}

export const TimelineRow = memo(function TimelineRow(props: RowProps) {
  const { item, showNames, draftKey, latest, threads } = props
  const { locale } = useLocale()
  if (item.type === 'day') {
    return (
      <p className="py-2 text-center text-[12px] font-semibold text-muted">
        <time dateTime={item.at} className="inline-block rounded-full bg-surface/70 px-3 py-0.5">
          {dayLabel(item.at, locale)}
        </time>
      </p>
    )
  }
  if (item.type === 'run') return <RunItem run={item.run} />
  if (item.type === 'pending') return <PendingRow message={item.message} />
  if (item.type === 'activity') {
    return <ActivityRow threadId={item.threadId} message={item.message} />
  }
  return <MessageRow {...{ item, showNames, draftKey, latest, threads }} />
}, sameRow)

/** Danh sách được dựng lại mỗi khi có tin mới, nên so nội dung thay vì so đối tượng bọc ngoài. */
function sameRow(before: RowProps, after: RowProps): boolean {
  const [a, b] = [before.item, after.item]
  if (before.conversationId !== after.conversationId || a.key !== b.key) return false
  if (before.latest !== after.latest) return false
  if (a.type === 'message' && b.type === 'message') {
    return (
      a.message === b.message &&
      a.run === b.run &&
      a.first === b.first &&
      a.thread?.count === b.thread?.count &&
      a.thread?.last === b.thread?.last &&
      a.thread?.run === b.thread?.run
    )
  }
  if (a.type === 'run' && b.type === 'run') return a.run === b.run
  if (a.type === 'pending' && b.type === 'pending') {
    return a.message === b.message && a.first === b.first
  }
  return a.type === b.type
}
