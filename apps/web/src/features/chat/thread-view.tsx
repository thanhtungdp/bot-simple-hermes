import { activeRun, canManageChannel, placeKey, topicKey, topicSide } from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import { cx, IconButton, Spinner } from '@simple/ui-web'
import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { CallButton } from '../call/call-button'
import { DropZone } from '../files/drop-zone'
import { PinnedBar } from '../room/pinned-bar'
import { TopicRail } from '../topics/topic-rail'
import { ActivityLine } from './activity-line'
import { Composer } from './composer'
import { ConversationFace } from './conversation-face'
import { MessageList } from './message-list'
import { useActivity } from './use-activity'
import { useMarkRead } from './use-mark-read'

function EmptyThread({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const loaded = useChat((state) => state.tails[conversation.id]?.start)
  const online = useChat((state) => state.link === 'online')
  const { agent, peer, title } = conversation
  const words = agent ? 'chat' : peer ? 'person' : undefined
  if (!loaded) {
    return (
      <div className="grid flex-1 place-items-center px-6 text-center text-muted">
        {online ? <Spinner size={28} /> : t('chat.offlineOpen')}
      </div>
    )
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
      <ConversationFace conversation={conversation} size={88} />
      <p className="mt-2 text-lg font-bold">
        {words ? t(`${words}.start`, { name: title }) : title}
      </p>
      <p className="max-w-80 text-muted">{t(`${words ?? 'channel'}.startHint`)}</p>
    </div>
  )
}

/** Tên nơi đang xem và một dòng phụ. Topic riêng thì hiện topic, còn lại hiện cuộc trò chuyện. */
function Heading({
  conversation,
  topic,
}: {
  conversation: Conversation
  topic: Topic | undefined
}) {
  const { id, title, agent, peer, agents, memberCount } = conversation
  const { t } = useLocale()
  const run = useChat((state) => activeRun(state.runs[id], topic && topicKey(topic)))
  const activity = useActivity({ conversationId: id, topicId: topic && topicKey(topic) })
  const own = topicKey(topic) !== null
  const size = t('channel.size', { people: memberCount, bots: agents.length })
  const status = agent
    ? t(run ? `run.${run.status}` : 'run.idle')
    : peer
      ? t('person.direct')
      : size
  return (
    <>
      {own ? (
        <span className="grid size-10 shrink-0 place-items-center text-[26px]" aria-hidden="true">
          {topic?.icon}
        </span>
      ) : (
        <ConversationFace conversation={conversation} run={run} size={40} />
      )}
      <div className="min-w-0 flex-1 pl-1">
        <h1 className="truncate font-bold">{own ? topic?.title : title}</h1>
        <ActivityLine activity={activity}>{own ? title : status}</ActivityLine>
      </div>
    </>
  )
}

export function ThreadView(props: {
  conversation: Conversation
  /** Topic đang xem, khi kênh có chia topic. */
  topic: Topic | undefined
  showBack: boolean
  panelOpen: boolean
  onTogglePanel: () => void
  /** Trống khi người này không được xem màn hình của bot. */
  onOpenScreen: (() => void) | undefined
}) {
  const { conversation, topic, showBack, panelOpen, onTogglePanel, onOpenScreen } = props
  const { id, title, agent, peer, lastSeq } = conversation
  const topicId = topicKey(topic)
  const place = useMemo(() => ({ conversationId: id, threadId: null, topicId }), [id, topicId])
  const { t } = useLocale()
  const navigate = useNavigate()
  const me = useMe()
  const top = useStore(topicSide, (state) => state.top)
  const link = useChat((state) => state.link)
  const hasItems = useChat(
    (state) =>
      Boolean(state.messages[id]?.some((message) => !message.erased)) ||
      state.pending.some((p) => p.conversationId === id),
  )
  useMarkRead(id, lastSeq, topic)
  const locked = topic?.closed && !canManageChannel(me, conversation)
  const name = topicId && topic ? topic.title : title
  const placeholder = topicId
    ? 'topic.placeholder'
    : agent || peer
      ? 'chat.placeholder'
      : 'channel.placeholder'

  return (
    <DropZone place={place} wallpaper={conversation.wallpaper}>
      <header className="pane flex h-16 shrink-0 items-center gap-2 border-b border-line px-2 sm:px-4">
        {showBack && (
          <IconButton icon="back" label={t('common.back')} onClick={() => navigate('/')} />
        )}
        <Heading conversation={conversation} topic={topic} />
        {onOpenScreen && (
          <IconButton icon="screen" label={t('screen.open')} onClick={onOpenScreen} />
        )}
        <CallButton conversation={conversation} topicId={topicId} />
        <IconButton
          icon="info"
          label={t(agent ? 'chat.openPanel' : peer ? 'person.openPanel' : 'channel.openPanel')}
          aria-pressed={panelOpen}
          onClick={onTogglePanel}
        />
      </header>
      {link !== 'online' && (
        <p role="status" className="bg-secondary px-4 py-2 text-center text-sm">
          {t(link === 'offline' ? 'network.offline' : 'network.connecting')}
        </p>
      )}
      <div className={cx('flex min-h-0 flex-1', top && 'flex-col')}>
        {topic && <TopicRail conversation={conversation} current={topic} />}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <PinnedBar conversationId={id} onOpen={panelOpen ? undefined : onTogglePanel} />
          {hasItems || topic ? (
            <MessageList
              key={placeKey(place)}
              conversation={conversation}
              place={place}
              empty={topic && t('topic.empty')}
            />
          ) : (
            <EmptyThread conversation={conversation} />
          )}
          {locked ? (
            <p className="p-4 pb-[calc(16px+env(safe-area-inset-bottom))] text-center text-muted">
              {t('topic.closed')}
            </p>
          ) : (
            <Composer
              conversation={conversation}
              place={place}
              placeholder={t(placeholder, { name })}
            />
          )}
        </div>
      </div>
    </DropZone>
  )
}
