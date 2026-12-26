import { unreadOf } from '@simple/chat-core'
import { router, useGlobalSearchParams, useSegments } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useGo } from '../../lib/go'
import { clearPushes, muteWhileViewing, onPushTap, resumePush } from '../../lib/push'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { placeOfUrl, recordOfUrl } from './push-url'

/** Nối thông báo của điện thoại với app: bấm thì mở đúng chỗ, đã đọc thì dọn thông báo cũ. */
export function usePushBridge() {
  const { t } = useLocale()
  const { id: userId } = useMe()
  const go = useGo()
  const engine = useEngine()
  const [, screen] = useSegments() as string[]
  const params = useGlobalSearchParams<{
    id?: string
    threadId?: string
    topic?: string
    tab?: string
  }>()
  /** Các cuộc trò chuyện đã đọc hết, nối thành chuỗi để chỉ chạy lại khi thật sự đổi. */
  const read = useChat(({ conversations }) =>
    conversations
      .filter((room) => unreadOf(room) === 0)
      .map(({ id }) => id)
      .join(),
  )

  const viewing = (url: string) => {
    const record = recordOfUrl(url)
    if (record) return screen === 'row' && record.id === params.id && params.tab === record.tab
    const place = placeOfUrl(url)
    if (!place || place.conversationId !== params.id) return false
    if (place.threadId) return screen === 't' && place.threadId === params.threadId
    return screen === 'c' && (place.topicId ?? '') === (params.topic ?? '')
  }
  const open = async (url: string) => {
    const place = placeOfUrl(url)
    if (viewing(url)) return
    const record = recordOfUrl(url)
    if (record) return go.record(record)
    const known = () =>
      engine.store.getState().conversations.some(({ id }) => id === place?.conversationId)
    // Nhóm vừa được thêm vào thì máy chưa biết, phải hỏi máy chủ trước rồi mới mở được.
    if (place && !known()) await engine.refreshConversations().catch(() => {})
    if (!place || !known()) router.dismissTo('/')
    else if (place.threadId) go.thread(place.conversationId, place.threadId)
    else go.chat(place)
  }
  const latest = useRef({ viewing, open })
  useEffect(() => {
    latest.current = { viewing, open }
  })

  // biome-ignore lint/correctness/useExhaustiveDependencies: đổi người dùng thì đăng ký lại
  useEffect(() => {
    // Mất mạng hoặc máy chủ bản cũ thì lần mở app sau thử lại.
    resumePush(t('push.channel')).catch(() => {})
  }, [userId, t])

  useEffect(() => {
    muteWhileViewing((url) => AppState.currentState === 'active' && latest.current.viewing(url))
    return onPushTap((url) => void latest.current.open(url))
  }, [])

  const { id, threadId, topic, tab } = params
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi chuyển sang nơi khác
  useEffect(() => {
    const done = new Set(read.split(','))
    const seen = (url: string) => {
      const place = placeOfUrl(url)
      // Luồng trả lời không tính vào số chưa đọc, nên phải mở ra xem thì mới dọn.
      return (
        latest.current.viewing(url) ||
        Boolean(place && !place.threadId && done.has(place.conversationId))
      )
    }
    const clear = () => {
      if (AppState.currentState === 'active') void clearPushes(seen).catch(() => {})
    }
    clear()
    const watch = AppState.addEventListener('change', clear)
    return () => watch.remove()
  }, [read, screen, id, threadId, topic, tab])
}
