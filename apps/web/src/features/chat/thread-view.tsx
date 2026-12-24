import type { Conversation } from '@simple/contracts'
import { BotFace, IconButton, Spinner } from '@simple/ui-web'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { DropZone } from '../files/drop-zone'
import { FileViewer } from '../files/file-viewer'
import { moodOf } from './bot-status'
import { Composer } from './composer'
import { MessageList } from './message-list'
import { activeRun } from './timeline'

/** Đang mở và đang nhìn thì mới tính là đã đọc. */
function useMarkRead(id: string, lastSeq: number) {
  const engine = useEngine()
  // Chạy lại khi có tin mới
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState === 'visible') engine.markRead(id)
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [engine, id, lastSeq])
}

function EmptyThread({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const loaded = useChat((state) => state.reachedStart[conversation.id])
  const online = useChat((state) => state.link === 'online')
  const { agent, title } = conversation
  if (!loaded) {
    return (
      <div className="grid flex-1 place-items-center px-6 text-center text-muted">
        {online ? <Spinner size={28} /> : t('chat.offlineOpen')}
      </div>
    )
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
      {agent && <BotFace color={agent.color} shape={agent.shape} size={88} />}
      <p className="mt-2 text-lg font-bold">{t('chat.start', { name: title })}</p>
      <p className="max-w-80 text-muted">{t('chat.startHint')}</p>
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
  const { id, title, agent, lastSeq } = conversation
  const { t } = useLocale()
  const navigate = useNavigate()
  const run = useChat((state) => activeRun(state.runs[id]))
  const link = useChat((state) => state.link)
  const hasItems = useChat(
    (state) =>
      Boolean(state.messages[id]?.length) || state.pending.some((p) => p.conversationId === id),
  )
  useMarkRead(id, lastSeq)

  return (
    <DropZone conversationId={id}>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-surface px-2 sm:px-4">
        {showBack && (
          <IconButton icon="back" label={t('common.back')} onClick={() => navigate('/')} />
        )}
        {agent && <BotFace color={agent.color} shape={agent.shape} mood={moodOf(run)} size={40} />}
        <div className="min-w-0 flex-1 pl-1">
          <h1 className="truncate font-bold">{title}</h1>
          <p className="truncate text-[13px] text-muted">
            {t(run ? `run.${run.status}` : 'run.idle')}
          </p>
        </div>
        <IconButton
          icon="panel"
          label={t('chat.openPanel')}
          aria-pressed={panelOpen}
          onClick={onTogglePanel}
        />
      </header>
      {link !== 'online' && (
        <p role="status" className="bg-secondary px-4 py-2 text-center text-sm">
          {t(link === 'offline' ? 'network.offline' : 'network.connecting')}
        </p>
      )}
      {hasItems ? (
        <MessageList key={id} conversation={conversation} />
      ) : (
        <EmptyThread conversation={conversation} />
      )}
      <Composer conversationId={id} name={title} />
      <FileViewer conversationId={id} />
    </DropZone>
  )
}
