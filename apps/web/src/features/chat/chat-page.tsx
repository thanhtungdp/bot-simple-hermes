import { BOT_COLORS } from '@simple/brand'
import { BotFace } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useColumns } from '../../lib/use-media'
import { BotPanel } from './bot-panel'
import { ConversationList } from './conversation-list'
import { ThreadView } from './thread-view'

function NothingOpen() {
  const { t } = useLocale()
  return (
    <main className="grid h-full flex-1 place-items-center bg-wall px-6 text-center">
      <div className="flex flex-col items-center gap-3 text-muted">
        <BotFace color={BOT_COLORS[4]} shape="round" size={88} />
        <p>{t('chat.pick')}</p>
      </div>
    </main>
  )
}

export function ChatPage() {
  const { id } = useParams()
  const engine = useEngine()
  const columns = useColumns()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  const [panelOpen, setPanelOpen] = useState(columns === 3)

  useEffect(() => {
    if (id) void engine.open(id)
  }, [engine, id])

  const phone = columns === 1
  const closePanel = () => setPanelOpen(false)
  return (
    <>
      {(!phone || !id) && (
        <div className={phone ? 'w-full' : 'list-column shrink-0'}>
          <ConversationList />
        </div>
      )}
      {(!phone || id) && (
        <div className="relative flex h-full min-w-0 flex-1">
          {conversation ? (
            <ThreadView
              conversation={conversation}
              showBack={phone}
              panelOpen={panelOpen}
              onTogglePanel={() => setPanelOpen(!panelOpen)}
            />
          ) : (
            <NothingOpen />
          )}
          {conversation && panelOpen && (
            <div
              className={
                columns === 3
                  ? 'w-90 shrink-0'
                  : 'absolute inset-y-0 right-0 z-10 w-full sm:max-w-90'
              }
            >
              <BotPanel conversation={conversation} onClose={closePanel} />
            </div>
          )}
        </div>
      )}
    </>
  )
}
