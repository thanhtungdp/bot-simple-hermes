import type { Run } from './agents'
import type { FileReview, Message, Reaction } from './chat'
import type { Person } from './users'

/** Một người đang gõ. Không có lời báo mới trong vài giây thì coi như đã thôi. */
export interface TypingNotice {
  type: 'typing'
  conversationId: string
  threadId: string | null
  /** Topic chứa chỗ đang gõ, kể cả khi đang gõ trong luồng trả lời. */
  topicId: string | null
  user: Person
}

/** Tin máy chủ đẩy xuống app qua WebSocket. */
export type LiveMessage =
  | TypingNotice
  /** `aside`: tin nằm trong phần bình luận của một dòng dữ liệu, không thuộc danh sách chat. */
  | { type: 'message'; message: Message; aside?: boolean }
  /** Cảm xúc của một tin vừa đổi, kèm đủ danh sách mới. */
  | { type: 'reactions'; conversationId: string; messageId: string; reactions: Reaction[] }
  /** File của bot vừa được duyệt hoặc trả lại. */
  | { type: 'review'; conversationId: string; messageId: string; review: FileReview }
  | { type: 'run'; run: Run }
  | { type: 'text'; conversationId: string; runId: string; offset: number; delta: string }
  /** Bảng tin của cuộc trò chuyện vừa đổi. */
  | { type: 'board'; conversationId: string }
  /** Có kênh mới, đổi tên kênh hoặc đổi thành viên, app cần tải lại danh sách. */
  | { type: 'conversations' }
  /** Danh sách lệnh chờ quản trị duyệt vừa đổi. */
  | { type: 'approvals' }
  /** Dòng của một bảng vừa đổi. `ids` trống nghĩa là đổi nhiều, cần tải lại phần đang xem. */
  | { type: 'records'; tableId: string; ids: string[] | null }
  /** Bộ dữ liệu, bảng, cột, cách xem hoặc quyền vừa đổi. */
  | { type: 'tables' }
  /** Sơ đồ tổ chức vừa đổi. `published` là bản cả công ty đang thấy cũng đổi. */
  | { type: 'chart'; version: number; published: boolean }
  /** Vai trò hoặc quyền của chính người này vừa đổi. */
  | { type: 'me' }
  /** Nhịp đều đặn để app biết kết nối còn sống. */
  | { type: 'beat' }
  /** Có thể đã lỡ sự kiện, app cần đồng bộ lại theo số thứ tự. */
  | { type: 'resync' }
