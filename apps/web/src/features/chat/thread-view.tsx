import type { Conversation } from '@simple/contracts'
import { IconButton, Spinner } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { DropZone } from '../files/drop-zone'
import { PinnedBar } from '../room/pinned-bar'
import { Composer } from './composer'
import { ConversationFace } from './conversation-face'
import { MessageList } from './message-list'
import { activeRun } from './timeline'
import { useMarkRead } from './use-mark-read'

function EmptyThread({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const loaded = useChat((state) => state.reachedStart[conversation.id])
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

export function ThreadView(props: {
  conversation: Conversation
  showBack: boolean
  panelOpen: boolean
  onTogglePanel: () => void
}) {
  const { conversation, showBack, panelOpen, onTogglePanel } = props
  const { id, title, agent, peer, agents, lastSeq, memberCount } = conversation
  const { t } = useLocale()
  const navigate = useNavigate()
  const run = useChat((state) => activeRun(state.runs[id]))
  const link = useChat((state) => state.link)
  const hasItems = useChat(
    (state) =>
      Boolean(state.messages[id]?.some((message) => !message.erased)) ||
      state.pending.some((p) => p.conversationId === id),
  )
  useMarkRead(id, lastSeq)

  return (
    <DropZone place={{ conversationId: id, threadId: null }}>
      <header className="pane flex h-16 shrink-0 items-center gap-2 border-b border-line px-2 sm:px-4">
        {showBack && (
          <IconButton icon="back" label={t('common.back')} onClick={() => navigate('/')} />
        )}
        <ConversationFace conversation={conversation} run={run} size={40} />
        <div className="min-w-0 flex-1 pl-1">
          <h1 className="truncate font-bold">{title}</h1>
          <p className="truncate text-[13px] text-muted">
            {agent
              ? t(run ? `run.${run.status}` : 'run.idle')
              : peer
                ? t('person.direct')
                : t('channel.size', { people: memberCount, bots: agents.length })}
          </p>
        </div>
        <IconButton
          icon="panel"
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
      <PinnedBar conversationId={id} onOpen={panelOpen ? undefined : onTogglePanel} />
      {hasItems ? (
        <MessageList key={id} conversation={conversation} />
      ) : (
        <EmptyThread conversation={conversation} />
      )}
      <Composer
        conversation={conversation}
        placeholder={t(agent || peer ? 'chat.placeholder' : 'channel.placeholder', { name: title })}
      />
    </DropZone>
  )
}
