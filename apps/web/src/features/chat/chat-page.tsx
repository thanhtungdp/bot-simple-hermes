import { BOT_COLORS } from '@simple/brand'
import type { Conversation } from '@simple/contracts'
import { BotFace, cx } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useColumns } from '../../lib/use-media'
import { ChannelPanel } from '../channels/channel-panel'
import { FileViewer } from '../files/file-viewer'
import { PersonPanel } from '../people/person-panel'
import { BotPanel } from './bot-panel'
import { ConversationList } from './conversation-list'
import { ThreadPanel } from './thread-panel'
import { ThreadView } from './thread-view'

function NothingOpen() {
  const { t } = useLocale()
  return (
    <main className="grid h-full flex-1 place-items-center wall px-6 text-center">
      <div className="flex flex-col items-center gap-3 text-muted">
        <BotFace color={BOT_COLORS[4]} shape="round" size={88} />
        <p>{t('chat.pick')}</p>
      </div>
    </main>
  )
}

/** Cột bên phải: chủ đề đang mở, hoặc thông tin của bot hay kênh. */
function SidePanel({
  conversation,
  threadId,
  onClosePanel,
}: {
  conversation: Conversation
  threadId: string | undefined
  onClosePanel: () => void
}) {
  const navigate = useNavigate()
  const wide = useColumns() === 3
  const width = threadId
    ? wide
      ? 'divider-l w-[min(440px,42%)]'
      : 'w-full'
    : wide
      ? 'w-90'
      : 'w-full sm:max-w-90'
  return (
    <div className={cx(wide ? 'shrink-0' : 'cover absolute inset-y-0 right-0 z-10', 'flex', width)}>
      {threadId ? (
        <ThreadPanel
          key={threadId}
          conversation={conversation}
          threadId={threadId}
          fullScreen={!wide}
          onClose={() => navigate(`/c/${conversation.id}`)}
        />
      ) : conversation.agent ? (
        <BotPanel conversation={conversation} onClose={onClosePanel} />
      ) : conversation.peer ? (
        <PersonPanel conversation={conversation} peer={conversation.peer} onClose={onClosePanel} />
      ) : (
        <ChannelPanel conversation={conversation} onClose={onClosePanel} />
      )}
    </div>
  )
}

export function ChatPage() {
  const { id, threadId } = useParams()
  const engine = useEngine()
  const columns = useColumns()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  const [panelOpen, setPanelOpen] = useState(columns === 3)

  useEffect(() => {
    if (id) void engine.open(id)
  }, [engine, id])

  const phone = columns === 1
  const showSide = Boolean(threadId) || panelOpen
  return (
    <>
      {(!phone || !id) && (
        <div className={phone ? 'min-h-0 w-full' : 'list-column shrink-0'}>
          <ConversationList />
        </div>
      )}
      {(!phone || id) && (
        <div className="frame-gap relative flex h-full min-w-0 flex-1">
          {conversation ? (
            <div className="flex min-w-0 flex-1" inert={showSide && columns !== 3}>
              <ThreadView
                conversation={conversation}
                showBack={phone}
                panelOpen={panelOpen}
                onTogglePanel={() => setPanelOpen(!panelOpen)}
              />
            </div>
          ) : (
            <NothingOpen />
          )}
          {conversation && showSide && (
            <SidePanel
              conversation={conversation}
              threadId={threadId}
              onClosePanel={() => setPanelOpen(false)}
            />
          )}
          {id && <FileViewer conversationId={id} />}
        </div>
      )}
    </>
  )
}
