import type { Conversation, Message } from '@simple/contracts'
import { type DBSchema, deleteDB, openDB } from 'idb'
import type { PendingMessage } from './chat-store'
import { conceal } from './expiry'
import type { LocalDb } from './local-db'
import type { FileSource } from './transport'

interface Schema extends DBSchema {
  conversations: { key: string; value: Conversation }
  messages: { key: [string, number]; value: Message; indexes: { expiresAt: string } }
  pending: { key: string; value: PendingMessage }
  blobs: { key: string; value: FileSource }
  meta: { key: string; value: string | null }
}

const nameFor = (userId: string) => `simple-${userId}`
const rangeOf = (id: string) => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])

const isNext = (later: Message | undefined, message: Message) =>
  !later || later.seq === message.seq + 1

/** Bản sao trên máy của trình duyệt, nằm trong IndexedDB. */
export async function openLocalDb(userId: string): Promise<LocalDb> {
  const db = await openDB<Schema>(nameFor(userId), 4, {
    upgrade(next, from, _to, tx) {
      if (from === 3) {
        tx.objectStore('messages').createIndex('expiresAt', 'expiresAt')
        return
      }
      // Đổi cấu trúc thì xóa bản sao cũ, dữ liệu sẽ được tải lại từ máy chủ.
      for (const name of Array.from(next.objectStoreNames)) next.deleteObjectStore(name)
      next.createObjectStore('conversations', { keyPath: 'id' })
      next
        .createObjectStore('messages', { keyPath: ['conversationId', 'seq'] })
        .createIndex('expiresAt', 'expiresAt')
      next.createObjectStore('pending', { keyPath: 'clientId' })
      next.createObjectStore('blobs')
      next.createObjectStore('meta')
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
      // Chỉ lấy phần cuối liền mạch. Tin cũ lẻ tẻ nằm trước một chỗ hở thì bỏ qua.
      while (cursor && found.length < limit && isNext(found.at(-1), cursor.value)) {
        found.push(cursor.value)
        cursor = await cursor.continue()
      }
      return found.reverse()
    },
    async saveMessages(items: Message[]) {
      const tx = db.transaction('messages', 'readwrite')
      await Promise.all([...items.map((item) => tx.store.put(item)), tx.done])
    },
    /** Mỗi cuộc trò chuyện chỉ giữ phần cuối trên máy, để dùng cả năm cũng không đầy bộ nhớ. */
    async trimMessages(conversationId: string, keep: number) {
      const tx = db.transaction('messages', 'readwrite')
      let cursor = await tx.store.openKeyCursor(rangeOf(conversationId), 'prev')
      if (cursor) cursor = await cursor.advance(keep)
      if (cursor) {
        const [, seq] = cursor.key
        await tx.store.delete(IDBKeyRange.bound([conversationId, 0], [conversationId, seq]))
      }
      await tx.done
    },
    /** Máy chủ vừa khôi phục dữ liệu cũ thì tin đã lưu trên máy không còn đúng. */
    async forgetIfRestored(history: string | null) {
      const tx = db.transaction(['messages', 'meta'], 'readwrite')
      const meta = tx.objectStore('meta')
      const restored = ((await meta.get('history')) ?? null) !== history
      if (restored) {
        await Promise.all([tx.objectStore('messages').clear(), meta.put(history, 'history')])
      }
      await tx.done
      return restored
    },
    /** Xóa nội dung các tin tự xóa đã tới giờ, ở cả những cuộc trò chuyện chưa mở. */
    async eraseExpired() {
      const tx = db.transaction('messages', 'readwrite')
      const due = IDBKeyRange.upperBound(new Date().toISOString())
      let cursor = await tx.store.index('expiresAt').openCursor(due)
      while (cursor) {
        await cursor.update(conceal(cursor.value))
        cursor = await cursor.continue()
      }
      await tx.done
    },
    clearMessages: (conversationId: string) => db.delete('messages', rangeOf(conversationId)),
    pending: () => db.getAll('pending'),
    savePending: (item: PendingMessage) => db.put('pending', item),
    deletePending: (clientId: string) => db.delete('pending', clientId),
    blob: (key: string) => db.get('blobs', key),
    saveBlob: (key: string, blob: FileSource) => db.put('blobs', blob, key),
    deleteBlob: (key: string) => db.delete('blobs', key),
    close: () => db.close(),
  }
}

export const wipeLocalDb = (userId: string) => deleteDB(nameFor(userId))
