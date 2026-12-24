import type { Message } from '@simple/contracts'
import { previewOf, shortTime } from '@simple/i18n'
import { BotFace, cx, Icon } from '@simple/ui-web'
import { Link } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { PersonFace } from '../people/person-face'
import { moodOf } from './bot-status'
import type { ThreadSummary } from './timeline'
import { useAgentLook } from './use-agent-look'

const threadPath = (conversationId: string, threadId: string) =>
  `/c/${conversationId}/t/${threadId}`

/** Dưới mỗi tin ở luồng chính: mở chủ đề, kèm tình hình bot đang làm tới đâu. */
export function ThreadLink({ message, thread }: { message: Message; thread: ThreadSummary }) {
  const { t, locale } = useLocale()
  const { count, last, run } = thread
  const agentId = run?.agentId ?? (last?.sender.kind === 'agent' ? last.sender.id : null)
  const agent = useAgentLook(message.conversationId, agentId)
  const to = threadPath(message.conversationId, message.id)
  if (count === 0 && !run) {
    return (
      <Link
        to={to}
        className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-[13px] text-muted hover:bg-hover hover:text-accent"
      >
        <Icon name="reply" size={14} />
        {t('thread.reply')}
      </Link>
    )
  }
  return (
    <Link
      to={to}
      className="mt-1 flex min-h-11 max-w-[min(100%,420px)] items-center gap-2 rounded-2xl border border-line bg-surface py-1.5 pr-3 pl-2 text-[13px] hover:bg-hover"
    >
      {agent ? (
        <BotFace color={agent.color} shape={agent.shape} mood={moodOf(run)} size={26} />
      ) : (
        last && <PersonFace id={last.sender.id} name={last.sender.name} size={26} />
      )}
      <span className="shrink-0 font-semibold text-accent">
        {count > 0 ? t('thread.count', { count }) : agent?.name}
      </span>
      <span className={cx('truncate', run?.status === 'failed' ? 'text-danger' : 'text-muted')}>
        {run ? t(`run.${run.status}`) : last && previewOf(last, t)}
      </span>
      {last && !run && (
        <time dateTime={last.createdAt} className="shrink-0 text-[12px] text-muted">
          {shortTime(last.createdAt, locale)}
        </time>
      )}
    </Link>
  )
}

export function ActivityRow({ threadId, message }: { threadId: string; message: Message }) {
  const { t } = useLocale()
  const root = useChat((state) =>
    state.messages[message.conversationId]?.find((item) => item.id === threadId),
  )
  return (
    <Link
      to={threadPath(message.conversationId, threadId)}
      className="mx-auto flex min-h-9 w-fit max-w-full items-center gap-1.5 rounded-full bg-surface/70 px-3 text-[13px] text-muted hover:bg-surface"
    >
      <Icon name="reply" size={14} />
      <span className="truncate">
        {root
          ? t('thread.activity', {
              name: message.sender.name,
              title: root.erased ? t('message.erased') : previewOf(root, t),
            })
          : t('thread.activityOld', { name: message.sender.name })}
      </span>
    </Link>
  )
}
