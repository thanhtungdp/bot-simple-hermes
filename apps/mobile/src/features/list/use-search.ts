import { api } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { useEffect, useState } from 'react'

const TYPING_MS = 250
/** Ngắn hơn mức này thì gần như tin nào cũng khớp. */
const MIN_SEARCH = 2
const NONE: Message[] = []

/** Tìm trong nội dung tin. Chờ người dùng ngừng gõ rồi mới hỏi máy chủ. */
export function useMessageSearch(query: string): Message[] {
  const [found, setFound] = useState<{ query: string; items: Message[] }>()
  const active = query.length >= MIN_SEARCH
  useEffect(() => {
    if (!active) return
    let stale = false
    const timer = setTimeout(async () => {
      const { items } = await api.search(query).catch(() => ({ items: NONE }))
      if (!stale) setFound({ query, items })
    }, TYPING_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query, active])
  return active && found ? found.items : NONE
}
