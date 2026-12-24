import type { Topic } from '@simple/contracts'
import { useEffect } from 'react'
import { useEngine } from '../../app/chat-provider'

/** Đang mở và đang nhìn thì mới tính là đã đọc. Kênh chia topic thì chỉ đọc topic đang xem. */
export function useMarkRead(id: string, lastSeq: number, topic: Topic | undefined) {
  const engine = useEngine()
  const topicId = topic?.id
  // Chạy lại khi có tin mới
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== 'visible') return
      if (topicId) engine.markTopicRead(id, topicId)
      else engine.markRead(id)
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [engine, id, lastSeq, topicId, topic?.unread])
}
