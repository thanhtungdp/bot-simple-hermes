import type { Conversation } from '@simple/contracts'
import { IconButton, Spinner } from '@simple/ui-web'
import { useEffect, useMemo } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { type Place, placeKey } from '../../store/chat-store'
import { covers, spanOf } from '../../store/span'
import { DropZone } from '../files/drop-zone'
import { ActivityLine } from './activity-line'
import { Composer } from './composer'
import { MessageList } from './message-list'
import { useActivity } from './use-activity'

/** Tin mở đầu đã trôi xa thì phần đang có chưa đủ cả luồng, nên tải riêng luồng này. */
function useThread(place: Place): boolean {
  const engine = useEngine()
  const loaded = useChat((state) => Boolean(state.tails[place.conversationId]))
  const ready = useChat((state) => {
    const span = spanOf(state, place)
    if (state.windows[placeKey(place)]) return true
    const root = state.messages[place.conversationId]?.find(({ id }) => id === place.threadId)
    return root !== undefined && covers(span, root.seq)
  })
  const online = useChat((state) => state.link === 'online')
  // Chạy lại khi có mạng trở lại
  useEffect(() => {
    if (loaded && !ready) void engine.history.older(place)
  }, [engine, place, loaded, ready, online])
  return ready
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
  const activity = useActivity({ conversationId: id, threadId })
  const place = useMemo(() => ({ conversationId: id, threadId, topicId: null }), [id, threadId])
  const ready = useThread(place)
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
      {ready ? (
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
