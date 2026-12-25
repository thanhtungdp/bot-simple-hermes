import { api } from '@simple/chat-core'
import type { SharedFile, SharedFilter, SharedLink } from '@simple/contracts'
import { useCallback, useEffect, useState } from 'react'
import { useChat } from '../../state/chat'

export interface Source<T> {
  items: T[] | undefined
  error: unknown
  more: (() => void) | undefined
}

/** Tải từng trang, và tải lại từ đầu khi có tin mới hoặc đổi điều kiện lọc trong lúc đang mở. */
function usePages<T>(
  conversationId: string,
  fetchPage: (before: string | undefined) => Promise<{ items: T[] }>,
  cursorOf: (item: T) => string,
  isLast: (page: T[]) => boolean,
): Source<T> {
  const [loaded, setLoaded] = useState<{ items: T[]; ended: boolean; from: typeof fetchPage }>()
  const [error, setError] = useState<unknown>()
  const seq = useChat(
    (state) => state.conversations.find(({ id }) => id === conversationId)?.lastSeq,
  )
  const load = useCallback(
    async (known: T[], wanted: () => boolean = () => true) => {
      const last = known.at(-1)
      try {
        const page = (await fetchPage(last && cursorOf(last))).items
        if (!wanted()) return
        setLoaded({ items: [...known, ...page], ended: isLast(page), from: fetchPage })
        setError(undefined)
      } catch (failure) {
        if (wanted()) setError(failure)
      }
    },
    [fetchPage, cursorOf, isLast],
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: tải lại khi có tin mới
  useEffect(() => {
    let current = true
    void load([], () => current)
    return () => {
      current = false
    }
  }, [load, seq])
  // Kết quả của lần lọc trước không được lẫn vào lần này.
  const items = loaded?.from === fetchPage ? loaded.items : undefined
  return { items, error, more: items && !loaded?.ended ? () => void load(items) : undefined }
}

const cursorOfFile = ({ file }: SharedFile) => file.id
const cursorOfLink = ({ messageId }: SharedLink) => messageId

export function useSharedFiles(
  conversationId: string,
  kind: 'image' | 'file',
  limit: number,
  filter?: SharedFilter,
) {
  const fetchPage = useCallback(
    (before?: string) => api.sharedFiles(conversationId, { ...filter, kind, before, limit }),
    [conversationId, kind, limit, filter],
  )
  const isLast = useCallback((page: SharedFile[]) => page.length < limit, [limit])
  return usePages(conversationId, fetchPage, cursorOfFile, isLast)
}

export function useSharedLinks(conversationId: string, limit: number, filter?: SharedFilter) {
  const fetchPage = useCallback(
    (before?: string) => api.sharedLinks(conversationId, { ...filter, before, limit }),
    [conversationId, limit, filter],
  )
  // Mỗi trang tính theo số tin có link, và một tin có thể có nhiều link.
  const isLast = useCallback(
    (page: SharedLink[]) => new Set(page.map(cursorOfLink)).size < limit,
    [limit],
  )
  return usePages(conversationId, fetchPage, cursorOfLink, isLast)
}
