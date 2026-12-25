import { covers, placeKey, spanOf } from '@simple/chat-core'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { useActivity } from '../../lib/use-activity'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { Header } from './header'
import { RoomFrame } from './room-frame'

type Params = { id: string; threadId: string; at?: string; key?: string }

/** Một luồng trả lời trong nhóm. */
export function ThreadScreen() {
  const { id, threadId, at, key = '' } = useLocalSearchParams<Params>()
  const { t } = useLocale()
  const engine = useEngine()
  const conversation = useChat((state) => state.conversations.find((item) => item.id === id))
  const place = useMemo(() => ({ conversationId: id, threadId, topicId: null }), [id, threadId])
  const jump = useMemo(() => (at ? { seq: Number(at), key } : undefined), [at, key])
  const activity = useActivity(place)
  const loaded = useChat((state) => Boolean(state.tails[id]))
  // Tin mở đầu đã trôi xa thì phần đang có chưa đủ cả luồng, nên tải riêng luồng này.
  const whole = useChat((state) => {
    if (state.windows[placeKey(place)]) return true
    const root = state.messages[id]?.find((message) => message.id === threadId)
    return root !== undefined && covers(spanOf(state, place), root.seq)
  })
  const online = useChat((state) => state.link === 'online')
  useEffect(() => {
    void engine.open(id)
  }, [engine, id])
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi có mạng trở lại
  useEffect(() => {
    if (loaded && !whole) void engine.history.older(place)
  }, [engine, place, loaded, whole, online])
  useEffect(() => {
    if (!conversation) router.dismissTo('/')
  }, [conversation])
  if (!conversation) return null
  return (
    <RoomFrame
      conversation={conversation}
      place={place}
      jump={jump}
      header={
        <Header
          title={t('thread.title')}
          detail={conversation.title}
          activity={activity}
          showBack
        />
      }
    />
  )
}
