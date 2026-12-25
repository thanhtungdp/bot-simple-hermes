import { api } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useEffect, useMemo, useState } from 'react'
import { useChat } from '../../state/chat'

/** Các file cùng tin với file đang mở, để lướt qua lại. Tin đã trôi xa thì hỏi máy chủ. */
export function useSiblings(conversationId: string, id: string) {
  const messages = useChat((state) => state.messages[conversationId])
  const [fetched, setFetched] = useState<FileInfo>()
  const [failed, setFailed] = useState(false)
  const local = useMemo(
    () => messages?.find(({ files }) => files.some((file) => file.id === id))?.files,
    [messages, id],
  )
  useEffect(() => {
    if (local) return
    let gone = false
    api.file(id).then(
      (file) => !gone && setFetched(file),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [id, local])
  const files = useMemo(
    () => local?.filter(({ duration }) => !duration) ?? (fetched ? [fetched] : []),
    [local, fetched],
  )
  return { files, failed }
}
