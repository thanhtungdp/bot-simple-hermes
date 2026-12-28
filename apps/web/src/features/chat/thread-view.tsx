import {
  activeRun,
  canManageChannel,
  chatTopics,
  placeKey,
  runLabel,
  topicKey,
  topicSide,
} from '@simple/chat-core'
import type { Conversation, Topic } from '@simple/contracts'
import { cx, IconButton, Spinner } from '@simple/ui-web'
import { type ReactNode, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { CallButton } from '../call/call-button'
import { DropZone } from '../files/drop-zone'
import { PinnedBar } from '../room/pinned-bar'
import { TopicRail } from '../topics/topic-rail'
import { usePane } from '../work/pane-context'
import { ThreadTitle } from '../work/thread-title'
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
  const { wide } = usePane()
  const size = t('channel.size', { people: memberCount, bots: agents.length })
  const status = agent ? t(run ? runLabel(run) : 'run.idle') : peer ? t('person.direct') : size
  return (
    <>
      {own && !wide ? (
        <span className="grid size-10 shrink-0 place-items-center text-[26px]" aria-hidden="true">
          {topic?.icon}
        </span>
      ) : (
        <ConversationFace conversation={conversation} run={run} size={40} />
      )}
      <div className="min-w-0 flex-1 pl-2">
        {wide && own && topic ? (
          <ThreadTitle key={topic.id} conversation={conversation} topic={topic} />
        ) : (
          <h1 className="truncate font-bold">{own ? topic?.title : title}</h1>
        )}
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
  /** Mở thread mới với bot này, hoặc topic mới khi đang nhắn tin. */
  onNew?: (() => void) | undefined
  /** Đang có nhiều khung cạnh nhau, đầu khung chỉ giữ nút thread mới và nút đóng. */
  many?: boolean
  quiet?: boolean
  /** Nút nằm ngoài cùng bên phải. */
  actions?: ReactNode
}) {
  const { conversation, topic, showBack, panelOpen, onTogglePanel, onOpenScreen } = props
  const { onNew, many = false, quiet, actions } = props
  const { wide } = usePane()
  const { id, title, agent, peer, lastSeq } = conversation
  const topicId = topicKey(topic)
  const place = useMemo(() => ({ conversationId: id, threadId: null, topicId }), [id, topicId])
  const { t } = useLocale()
  const navigate = useNavigate()
  const me = useMe()
  const railTopics = wide ? [] : chatTopics(conversation)
  const top = useStore(topicSide, (state) => state.top)
  const link = useChat((state) => state.link)
  const hasItems = useChat(
    (state) =>
      Boolean(state.messages[id]?.some((message) => !message.erased)) ||
      state.pending.some((p) => p.conversationId === id),
  )
  useMarkRead(id, lastSeq, topic)
  const canWrite = me.permissions.includes('chat.write')
  const locked = topic?.closed && !canManageChannel(me, conversation)
  const name = topicId && topic ? topic.title : title
  const placeholder = topicId
    ? 'topic.placeholder'
    : agent || peer
      ? 'chat.placeholder'
      : 'channel.placeholder'

  return (
    <DropZone place={place} wallpaper={conversation.wallpaper} inside={many}>
      <header className="pane flex h-16 shrink-0 items-center gap-0.5 border-b border-line px-2 sm:px-4">
        {showBack && (
          <IconButton icon="back" label={t('common.back')} onClick={() => navigate('/')} />
        )}
        <Heading conversation={conversation} topic={topic} />
        {onOpenScreen && !many && (
          <IconButton icon="screen" label={t('screen.open')} onClick={onOpenScreen} />
        )}
        {!many && <CallButton conversation={conversation} topicId={topicId} />}
        {!many && (
          <IconButton
            icon="info"
            label={t(agent ? 'chat.openPanel' : peer ? 'person.openPanel' : 'channel.openPanel')}
            aria-pressed={panelOpen}
            onClick={onTogglePanel}
          />
        )}
        {onNew && agent && canWrite && (
          <IconButton
            icon="plus"
            label={t(wide ? 'work.newThread' : 'topic.new')}
            onClick={onNew}
          />
        )}
        {actions}
      </header>
      {link !== 'online' && (
        <p role="status" className="bg-secondary px-4 py-2 text-center text-sm">
          {t(link === 'offline' ? 'network.offline' : 'network.connecting')}
        </p>
      )}
      <div className={cx('flex min-h-0 flex-1', top && !wide && 'flex-col')}>
        {topic && railTopics.length > 0 && (
          <TopicRail conversation={conversation} topics={railTopics} current={topic} />
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <PinnedBar conversationId={id} onOpen={panelOpen || many ? undefined : onTogglePanel} />
          {hasItems || topic ? (
            <MessageList
              key={placeKey(place)}
              conversation={conversation}
              place={place}
              empty={topic && t(topic.task ? 'work.empty' : 'topic.empty')}
            />
          ) : (
            <EmptyThread conversation={conversation} />
          )}
          {locked ? (
            <p className="p-4 pb-[calc(16px+env(safe-area-inset-bottom))] text-center text-muted">
              {t(topic?.task ? 'work.closed' : 'topic.closed')}
            </p>
          ) : (
            <Composer
              conversation={conversation}
              place={place}
              placeholder={t(placeholder, { name })}
              quiet={quiet}
            />
          )}
        </div>
      </div>
    </DropZone>
  )
}
