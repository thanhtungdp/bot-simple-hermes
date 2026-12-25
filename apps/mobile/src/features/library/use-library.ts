import { type LibraryQuery, openLibrary } from '@simple/chat-core'
import { useEffect, useMemo } from 'react'
import { useStore } from 'zustand'
import { useChat } from '../../state/chat'

/** Tin tới dồn dập thì gộp lại, không hỏi máy chủ theo từng tin. */
const SETTLE_MS = 1_200

export function useLibrary(query: LibraryQuery) {
  const { tab, conversationId, filter, limit } = query
  const list = useMemo(() => {
    const wanted = { tab, conversationId, ...(filter && { filter }), ...(limit && { limit }) }
    return openLibrary(wanted)
  }, [tab, conversationId, filter, limit])
  const seq = useChat(({ conversations }) =>
    conversations.reduce(
      (sum, { id, lastSeq }) => (!conversationId || id === conversationId ? sum + lastSeq : sum),
      0,
    ),
  )
  // Tải lại khi có tin mới
  useEffect(() => {
    void seq
    const wait = list.store.getState().items ? SETTLE_MS : 0
    const timer = setTimeout(list.refresh, wait)
    return () => clearTimeout(timer)
  }, [list, seq])
  return { ...useStore(list.store), more: list.more }
}
