import type { Conversation } from '@simple/contracts'
import { IconButton, Spinner } from '@simple/ui-web'
import { useEffect } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { DropZone } from '../files/drop-zone'
import { ActivityLine } from './activity-line'
import { Composer } from './composer'
import { MessageList } from './message-list'
import { useActivity } from './use-activity'

/** Tin mở đầu đã trôi xa thì tải dần tin cũ tới khi gặp. */
function useThreadRoot(conversationId: string, threadId: string): boolean {
  const engine = useEngine()
  const messages = useChat((state) => state.messages[conversationId])
  const found = messages?.some((message) => message.id === threadId) ?? false
  useEffect(() => {
    if (!found && messages?.length) void engine.loadOlder(conversationId)
  }, [engine, conversationId, found, messages])
  return found
}

export function ThreadPanel({
  conversation,
  threadId,
  fullScreen,
  onClose,
}: {
  conversation: Conversation
  threadId: string
  fullScreen: boolean
  onClose: () => void
}) {
  const { t } = useLocale()
  const { id, title } = conversation
  const found = useThreadRoot(id, threadId)
  const activity = useActivity({ conversationId: id, threadId })
  const place = { conversationId: id, threadId, topicId: null }
  return (
    <DropZone place={place} wallpaper={conversation.wallpaper}>
      <header className="pane flex h-16 shrink-0 items-center gap-2 border-b border-line px-2 sm:px-4">
        {fullScreen && <IconButton icon="back" label={t('common.back')} onClick={onClose} />}
        <div className="min-w-0 flex-1 pl-1">
          <h2 className="truncate font-bold">{t('thread.title')}</h2>
          <ActivityLine activity={activity}>{title}</ActivityLine>
        </div>
        {!fullScreen && <IconButton icon="close" label={t('common.close')} onClick={onClose} />}
      </header>
      {found ? (
        <MessageList key={threadId} conversation={conversation} place={place} />
      ) : (
        <div className="grid flex-1 place-items-center">
          <Spinner size={28} />
        </div>
      )}
      <Composer conversation={conversation} place={place} placeholder={t('thread.placeholder')} />
    </DropZone>
  )
}
