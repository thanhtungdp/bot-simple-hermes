import type { Place } from '@simple/chat-core'

const ROOM = /^\/c\/([\w-]+)(?:\/(t|topic)\/([\w-]+))?$/

/** Đọc đường dẫn máy chủ gửi kèm thông báo. Không phải một cuộc trò chuyện thì trả về rỗng. */
export function placeOfUrl(url: string): Place | undefined {
  const [, conversationId, kind, id] = ROOM.exec(url) ?? []
  if (!conversationId) return undefined
  return {
    conversationId,
    threadId: kind === 't' ? (id ?? null) : null,
    topicId: kind === 'topic' ? (id ?? null) : null,
  }
}

const RECORD = /^\/data\/([\w-]+)\/r\/([\w-]+)(?:\?tab=(\w+))?$/

/** Bình luận của một dòng trong bảng thì mở đúng dòng đó. */
export function recordOfUrl(url: string) {
  const [, tableId, id, tab] = RECORD.exec(url) ?? []
  return tableId && id ? { tableId, id, ...(tab && { tab }) } : undefined
}
