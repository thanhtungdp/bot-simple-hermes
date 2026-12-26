import { api, type GalleryItem, gallery, galleryOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useEffect, useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { useChat } from '../../state/chat'

/** Các file cùng tin với file đang mở, để lướt qua lại. Tin đã trôi xa thì hỏi máy chủ. */
export function useSiblings(conversationId: string, id: string) {
  const opened = useStore(gallery, ({ items }) => items)
  const loose = useStore(gallery, (state) => state.loose)
  const messages = useChat((state) => state.messages[conversationId])
  const [fetched, setFetched] = useState<FileInfo>()
  const [failed, setFailed] = useState(false)
  const local = useMemo(
    () =>
      opened.length > 0
        ? opened
        : messages?.filter(({ files }) => files.some((file) => file.id === id)).flatMap(galleryOf),
    [opened, messages, id],
  )
  useEffect(() => {
    if (local?.length || loose.length > 0) return
    let gone = false
    api.file(id).then(
      (file) => !gone && setFetched(file),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [id, local, loose])
  const files = useMemo(
    (): { file: FileInfo; place?: GalleryItem }[] =>
      loose.length > 0
        ? loose.map((file) => ({ file }))
        : local?.length
          ? local.map((place) => ({ file: place.file, place }))
          : fetched
            ? [{ file: fetched }]
            : [],
    [local, fetched, loose],
  )
  return { files, failed, fromLibrary: opened.length > 0 }
}
