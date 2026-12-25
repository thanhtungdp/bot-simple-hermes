import type { Message, SharedFile } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'

/** File trong khung xem, kèm chỗ của tin đã gửi nó để nhảy về. */
export type GalleryItem = Pick<
  SharedFile,
  'file' | 'conversationId' | 'threadId' | 'topicId' | 'seq'
>

/** Danh sách mà file đang xem được mở ra từ đó, nên lướt qua lại được cả kho. */
export const gallery = createStore<{ items: GalleryItem[] }>(() => ({ items: [] }))

/** Các file cùng tin. Tin thoại nghe ngay trong khung chat nên không tính. */
export const galleryOf = ({ files, conversationId, threadId, topicId, seq }: Message) =>
  files
    .filter(({ duration }) => !duration)
    .map((file): GalleryItem => ({ file, conversationId, threadId, topicId, seq }))
