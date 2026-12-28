import { BOT_COLORS } from '@simple/brand'
import { api, setWorkMode, sideOf, topicAt, topicKey, workMode } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { BotFace, cx } from '@simple/ui-web'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { placePath } from '../../lib/paths'
import { useColumns } from '../../lib/use-media'
import { ChannelPanel } from '../channels/channel-panel'
import { FileViewer } from '../files/file-viewer'
import { PersonPanel } from '../people/person-panel'
import { TopicDialog } from '../topics/topic-dialog'
import type { Spot } from '../work/panes'
import { usePaneRoom } from '../work/use-pane-room'
import { WorkPanes } from '../work/work-panes'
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

/** `fresh` là đang soạn thread mới với bot này. */
export function ChatPage({ fresh = false }: { fresh?: boolean }) {
  const { id, threadId, topicId } = useParams()
  const engine = useEngine()
  const columns = useColumns()
  const navigate = useNavigate()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  // Nhóm và người vẫn hiện như Nhắn tin, chế độ làm việc chỉ dành cho bot.
  // Luồng trả lời nằm trong topic của tin mở đầu.
  const rootTopic = useChat(
    (state) =>
      state.messages[id ?? '']?.find(
        (message) => message.id === threadId || message.threadId === threadId,
      )?.topicId,
  )
  const topic = conversation && topicAt(conversation, threadId ? rootTopic : topicId)
  // Luồng trả lời chưa tải xong thì chưa biết nó thuộc thread nào.
  const unsure = Boolean(threadId) && rootTopic === undefined
  // Mở thẳng một nơi từ thông báo hay kết quả tìm thì chuyển sang đúng chế độ của nơi đó.
  const side = unsure || !conversation ? undefined : fresh ? 'work' : sideOf(conversation, topic)
  const on = useStore(workMode, (mode) => mode.on)
  const working = Boolean(conversation?.agent) && (side ? side === 'work' : on)
  // Chỉ chạy khi chỗ đang mở đổi, để bấm đổi chế độ không bị kéo ngược lại.
  useEffect(() => {
    if (side) setWorkMode({ on: side === 'work' })
  }, [side, topic?.id])
  const [adding, setAdding] = useState(false)
  const [chatPanel, setPanel] = useState(columns === 3 && (engine.trail.panelOpen ?? true))
  // Làm việc cần chỗ cho các khung, nên bảng thông tin chỉ hiện khi bấm.
  const [workPanel, setWorkPanel] = useState(false)
  const panelOpen = working ? workPanel : chatPanel && !fresh
  const setPanelOpen = useCallback(
    (open: boolean) => {
      if (working) return setWorkPanel(open)
      setPanel(open)
      if (columns === 3) engine.trail.keepPanel(open)
    },
    [engine, columns, working],
  )
  const manages = useMe().permissions.includes('agents.manage')
  const [screenOpen, setScreenOpen] = useState(false)
  // Màn hình hẹp thì bảng che hết khung chat, nên chuyển qua cuộc trò chuyện khác là đóng.
  const [shownId, setShownId] = useState(id)
  if (shownId !== id) {
    setShownId(id)
    setScreenOpen(false)
    if (columns !== 3) {
      setPanel(false)
      setWorkPanel(false)
    }
  }

  const currentTopic = topicKey(topic)
  const spot = useMemo<Spot | undefined>(
    () => (id ? { conversationId: id, topicId: fresh ? null : currentTopic, fresh } : undefined),
    [id, currentTopic, fresh],
  )
  const [frame, room] = usePaneRoom()

  const known = Boolean(conversation)
  useEffect(() => {
    if (!id || !known || fresh) return
    engine.trail.visit({
      conversationId: id,
      threadId: threadId ?? null,
      topicId: currentTopic,
    })
  }, [engine, id, known, fresh, threadId, currentTopic])

  useEffect(() => {
    if (id) void engine.openPlace({ conversationId: id, threadId: null, topicId: currentTopic })
  }, [engine, id, currentTopic])

  // Bảng đang che khung chat thì đóng lại khi nhảy tới một tin.
  const [params] = useSearchParams()
  const docked = working && columns === 3 && params.has('file')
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
  const showSide = !docked && (Boolean(threadId) || panelOpen || screenOpen)
  const onOpenScreen = manages && conversation?.agent ? () => setScreenOpen(true) : undefined
  const onBack = phone ? () => void navigate('/') : undefined
  return (
    <>
      {(!phone || !id) && (
        <div className={phone ? 'min-h-0 w-full' : 'list-column shrink-0'}>
          <ConversationList />
        </div>
      )}
      {(!phone || id) && (
        <div className="relative flex h-full min-w-0 flex-1">
          {conversation ? (
            <div ref={frame} className="flex min-w-0 flex-1" inert={showSide && columns !== 3}>
              {working && spot ? (
                <WorkPanes
                  spot={spot}
                  unsure={unsure}
                  room={room}
                  onBack={onBack}
                  panelOpen={panelOpen}
                  onTogglePanel={() => setPanelOpen(!panelOpen)}
                  onOpenScreen={onOpenScreen}
                />
              ) : (
                <ThreadView
                  conversation={conversation}
                  topic={topic}
                  showBack={phone}
                  panelOpen={panelOpen}
                  onTogglePanel={() => setPanelOpen(!panelOpen)}
                  onOpenScreen={onOpenScreen}
                  onNew={() => setAdding(true)}
                />
              )}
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
          {conversation && adding && (
            <TopicDialog
              conversationId={conversation.id}
              prepare={async () => {
                if (conversation.topicsEnabled) return
                await engine.changeConversation(api.setTopics(conversation.id, true))
              }}
              onClose={() => setAdding(false)}
              onCreated={(made) =>
                navigate(placePath({ conversationId: conversation.id, topicId: made.id }))
              }
            />
          )}
          {id && <FileViewer conversationId={id} docked={docked} />}
        </div>
      )}
    </>
  )
}
