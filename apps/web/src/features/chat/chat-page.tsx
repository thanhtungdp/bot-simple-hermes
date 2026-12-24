import { BOT_COLORS } from '@simple/brand'
import type { Conversation } from '@simple/contracts'
import { BotFace, cx } from '@simple/ui-web'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { placePath } from '../../lib/paths'
import { useColumns } from '../../lib/use-media'
import { topicAt, topicKey } from '../../store/topics'
import { ChannelPanel } from '../channels/channel-panel'
import { FileViewer } from '../files/file-viewer'
import { PersonPanel } from '../people/person-panel'
import { BotPanel } from './bot-panel'
import { ConversationList } from './conversation-list'
import { ThreadPanel } from './thread-panel'
import { ThreadView } from './thread-view'

const ScreenPanel = lazy(async () => ({
  default: (await import('../screen/screen-panel')).ScreenPanel,
}))

function NothingOpen() {
  const { t } = useLocale()
  return (
    <main className="grid h-full flex-1 place-items-center chat-wall px-6 text-center">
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
  topicId,
  screenOpen,
  onCloseScreen,
  onClosePanel,
}: {
  conversation: Conversation
  threadId: string | undefined
  /** Đóng luồng trả lời thì về lại topic này. */
  topicId: string | null
  /** Đang xem màn hình máy tính của bot. */
  screenOpen: boolean
  onCloseScreen: () => void
  onClosePanel: () => void
}) {
  const navigate = useNavigate()
  const wide = useColumns() === 3
  const { agent } = conversation
  const width = () => {
    if (screenOpen) return wide ? 'divider-l w-[58%]' : 'w-full'
    if (threadId) return wide ? 'divider-l w-[min(440px,42%)]' : 'w-full'
    return wide ? 'w-90' : 'w-full sm:max-w-90'
  }
  return (
    <div
      className={cx(wide ? 'shrink-0' : 'cover absolute inset-y-0 right-0 z-10', 'flex', width())}
    >
      {screenOpen && agent ? (
        <Suspense>
          <ScreenPanel key={agent.id} agent={agent} onClose={onCloseScreen} />
        </Suspense>
      ) : threadId ? (
        <ThreadPanel
          key={threadId}
          conversation={conversation}
          threadId={threadId}
          fullScreen={!wide}
          onClose={() => navigate(placePath({ conversationId: conversation.id, topicId }))}
        />
      ) : conversation.agent ? (
        <BotPanel key={conversation.id} conversation={conversation} onClose={onClosePanel} />
      ) : conversation.peer ? (
        <PersonPanel
          key={conversation.id}
          conversation={conversation}
          peer={conversation.peer}
          onClose={onClosePanel}
        />
      ) : (
        <ChannelPanel key={conversation.id} conversation={conversation} onClose={onClosePanel} />
      )}
    </div>
  )
}

export function ChatPage() {
  const { id, threadId, topicId } = useParams()
  const engine = useEngine()
  const columns = useColumns()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  // Luồng trả lời nằm trong topic của tin mở đầu.
  const rootTopic = useChat(
    (state) =>
      state.messages[id ?? '']?.find(
        (message) => message.id === threadId || message.threadId === threadId,
      )?.topicId,
  )
  const topic = conversation && topicAt(conversation, threadId ? rootTopic : topicId)
  const [panelOpen, setPanel] = useState(columns === 3 && (engine.trail.panelOpen ?? true))
  const setPanelOpen = useCallback(
    (open: boolean) => {
      setPanel(open)
      if (columns === 3) engine.trail.keepPanel(open)
    },
    [engine, columns],
  )
  const manages = useMe().permissions.includes('agents.manage')
  const [screenOpen, setScreenOpen] = useState(false)
  // Màn hình hẹp thì bảng che hết khung chat, nên chuyển qua cuộc trò chuyện khác là đóng.
  const [shownId, setShownId] = useState(id)
  if (shownId !== id) {
    setShownId(id)
    setScreenOpen(false)
    if (columns !== 3) setPanel(false)
  }

  const known = Boolean(conversation)
  const currentTopic = topicKey(topic)
  useEffect(() => {
    if (!id || !known) return
    engine.trail.visit({
      conversationId: id,
      threadId: threadId ?? null,
      topicId: currentTopic,
    })
  }, [engine, id, known, threadId, currentTopic])

  useEffect(() => {
    if (id) void engine.open(id)
  }, [engine, id])

  // Bảng đang che khung chat thì đóng lại khi nhảy tới một tin.
  const [params] = useSearchParams()
  const jump = params.get('at')
  useEffect(() => {
    if (jump && columns !== 3) setPanelOpen(false)
  }, [jump, columns, setPanelOpen])

  const phone = columns === 1
  // Quay lại từ Cài đặt hay Duyệt thì mở tiếp cuộc trò chuyện đang dở. Điện thoại thì về danh sách.
  const { last } = engine.trail
  const resumable = useChat((state) => state.conversations.some((item) => item.id === last))
  if (!id && !phone && last && resumable) {
    return <Navigate to={placePath(engine.trail.placeOf(last))} replace />
  }
  const showSide = Boolean(threadId) || panelOpen || screenOpen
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
                topic={topic}
                showBack={phone}
                panelOpen={panelOpen}
                onTogglePanel={() => setPanelOpen(!panelOpen)}
                onOpenScreen={manages && conversation.agent ? () => setScreenOpen(true) : undefined}
              />
            </div>
          ) : (
            <NothingOpen />
          )}
          {conversation && showSide && (
            <SidePanel
              conversation={conversation}
              threadId={threadId}
              topicId={topicKey(topic)}
              screenOpen={screenOpen}
              onCloseScreen={() => setScreenOpen(false)}
              onClosePanel={() => setPanelOpen(false)}
            />
          )}
          {id && <FileViewer conversationId={id} />}
        </div>
      )}
    </>
  )
}
