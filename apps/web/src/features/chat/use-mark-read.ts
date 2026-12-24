import { useEffect } from 'react'
import { useEngine } from '../../app/chat-provider'

/** Đang mở và đang nhìn thì mới tính là đã đọc. */
export function useMarkRead(id: string, lastSeq: number) {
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
