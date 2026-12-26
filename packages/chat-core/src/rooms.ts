import type { Conversation, Message } from '@simple/contracts'
import type { ChatState, ChatStore } from './chat-store'

/** Cuộc trò chuyện trong danh sách, hoặc phần bình luận của một dòng dữ liệu đã mở. */
export const findRoom = (
  { conversations, rooms }: Pick<ChatState, 'conversations' | 'rooms'>,
  id: string,
): Conversation | undefined => conversations.find((item) => item.id === id) ?? rooms[id]

export const keepRoom = (store: ChatStore, room: Conversation) =>
  store.setState(({ rooms }) => ({ rooms: { ...rooms, [room.id]: room } }))

/** Bỏ tin khỏi bộ nhớ. Bản sao trên máy vẫn còn nên mở lại vẫn thấy ngay. */
export function forgetRooms(store: ChatStore, ids: string[]) {
  if (ids.length === 0) return
  const without = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => !ids.includes(id)))
  store.setState(({ messages, tails, windows }) => ({
    messages: without(messages),
    tails: without(tails),
    windows: Object.fromEntries(
      Object.entries(windows).filter(([, window]) => !ids.includes(window.conversationId)),
    ),
  }))
}

/** Bản sao trên máy có thể do phiên bản cũ của app lưu, chưa có các trường của kênh nhóm. */
export const upgraded = (item: Conversation): Conversation => ({
  ...item,
  peer: item.peer ?? null,
  agents: item.agents ?? (item.agent ? [item.agent] : []),
  memberCount: item.memberCount ?? 1,
  createdBy: item.createdBy ?? null,
  muted: item.muted ?? false,
  pinned: item.pinned ?? false,
  wallpaper: item.wallpaper ?? null,
  ttlHours: item.ttlHours ?? null,
  topicsEnabled: item.topicsEnabled ?? false,
  topics: item.topics ?? [],
  record: item.record ?? null,
})

/** Bình luận mới. Chưa mở phần bình luận này thì không cần nhớ gì. */
export function receiveComment(store: ChatStore, message: Message) {
  const room = store.getState().rooms[message.conversationId]
  if (!room || message.seq <= room.lastSeq) return
  keepRoom(store, { ...room, lastSeq: message.seq, lastMessage: message })
}
