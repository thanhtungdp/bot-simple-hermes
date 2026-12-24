import type { Conversation, Message } from '@simple/contracts'
import { type DBSchema, deleteDB, openDB } from 'idb'
import type { PendingMessage } from '../store/chat-store'

interface Schema extends DBSchema {
  conversations: { key: string; value: Conversation }
  messages: { key: [string, number]; value: Message }
  pending: { key: string; value: PendingMessage }
  blobs: { key: string; value: Blob }
}

const nameFor = (userId: string) => `simple-${userId}`
const rangeOf = (id: string) => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])

/** Bản sao trên máy: mở lại kênh thấy ngay, và tin chưa gửi không mất khi đóng app. */
export async function openLocalDb(userId: string) {
  const db = await openDB<Schema>(nameFor(userId), 2, {
    upgrade(next) {
      // Đổi cấu trúc thì xóa bản sao cũ, dữ liệu sẽ được tải lại từ máy chủ.
      for (const name of Array.from(next.objectStoreNames)) next.deleteObjectStore(name)
      next.createObjectStore('conversations', { keyPath: 'id' })
      next.createObjectStore('messages', { keyPath: ['conversationId', 'seq'] })
      next.createObjectStore('pending', { keyPath: 'clientId' })
      next.createObjectStore('blobs')
    },
  })
  return {
    conversations: () => db.getAll('conversations'),
    async saveConversations(items: Conversation[]) {
      const tx = db.transaction('conversations', 'readwrite')
      await tx.store.clear()
      await Promise.all([...items.map((item) => tx.store.put(item)), tx.done])
    },
    async recentMessages(conversationId: string, limit: number) {
      const found: Message[] = []
      let cursor = await db
        .transaction('messages')
        .store.openCursor(rangeOf(conversationId), 'prev')
      while (cursor && found.length < limit) {
        found.push(cursor.value)
        cursor = await cursor.continue()
      }
      return found.reverse()
    },
    async saveMessages(items: Message[]) {
      const tx = db.transaction('messages', 'readwrite')
      await Promise.all([...items.map((item) => tx.store.put(item)), tx.done])
    },
    clearMessages: (conversationId: string) => db.delete('messages', rangeOf(conversationId)),
    pending: () => db.getAll('pending'),
    savePending: (item: PendingMessage) => db.put('pending', item),
    deletePending: (clientId: string) => db.delete('pending', clientId),
    blob: (key: string) => db.get('blobs', key),
    saveBlob: (key: string, blob: Blob) => db.put('blobs', blob, key),
    deleteBlob: (key: string) => db.delete('blobs', key),
    close: () => db.close(),
  }
}

export type LocalDb = Awaited<ReturnType<typeof openLocalDb>>

export const wipeLocalDb = (userId: string) => deleteDB(nameFor(userId))
