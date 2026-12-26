import type { Conversation, Message } from '@simple/contracts'
import type { ChatState, ChatStore } from './chat-store'
import { dataApi } from './tables/api'

/** Cuộc trò chuyện trong danh sách, hoặc phần bình luận của một dòng dữ liệu đã mở. */
export const findRoom = (
  { conversations, rooms }: Pick<ChatState, 'conversations' | 'rooms'>,
  id: string,
): Conversation | undefined => conversations.find((item) => item.id === id) ?? rooms[id]

const keep = (store: ChatStore, room: Conversation) =>
  store.setState(({ rooms }) => ({ rooms: { ...rooms, [room.id]: room } }))

/** Mở phần bình luận của một dòng. Phần này không nằm trong danh sách chat. */
export async function openRecordRoom(store: ChatStore, tableId: string, recordId: string) {
  const room = await dataApi.openComments(tableId, recordId)
  keep(store, room)
  return room.id
}

/** Bình luận mới. Chưa mở phần bình luận này thì không cần nhớ gì. */
export function receiveComment(store: ChatStore, message: Message) {
  const room = store.getState().rooms[message.conversationId]
  if (!room || message.seq <= room.lastSeq) return
  keep(store, { ...room, lastSeq: message.seq, lastMessage: message })
}
