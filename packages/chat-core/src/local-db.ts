import type { Conversation, Message } from '@simple/contracts'
import type { PendingMessage } from './chat-store'
import type { FileSource } from './transport'

/** Bản sao trên máy: mở lại kênh thấy ngay, và tin chưa gửi không mất khi đóng app. */
export interface LocalDb {
  conversations: () => Promise<Conversation[]>
  saveConversations: (items: Conversation[]) => Promise<void>
  /** Chỉ phần cuối liền mạch. Tin cũ lẻ tẻ nằm trước một chỗ hở thì bỏ qua. */
  recentMessages: (conversationId: string, limit: number) => Promise<Message[]>
  saveMessages: (items: Message[]) => Promise<void>
  /** Mỗi cuộc trò chuyện chỉ giữ phần cuối trên máy, để dùng cả năm cũng không đầy bộ nhớ. */
  trimMessages: (conversationId: string, keep: number) => Promise<void>
  /** Máy chủ vừa khôi phục dữ liệu cũ thì tin đã lưu trên máy không còn đúng. */
  forgetIfRestored: (history: string | null) => Promise<boolean>
  /** Xóa nội dung các tin tự xóa đã tới giờ, ở cả những cuộc trò chuyện chưa mở. */
  eraseExpired: () => Promise<void>
  clearMessages: (conversationId: string) => Promise<void>
  pending: () => Promise<PendingMessage[]>
  savePending: (item: PendingMessage) => Promise<unknown>
  deletePending: (clientId: string) => Promise<void>
  blob: (key: string) => Promise<FileSource | undefined>
  saveBlob: (key: string, file: FileSource) => Promise<unknown>
  deleteBlob: (key: string) => Promise<void>
  close: () => void
}
