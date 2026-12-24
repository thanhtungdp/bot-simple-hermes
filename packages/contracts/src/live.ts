import type { Run } from './agents'
import type { FileReview, Message, Reaction } from './chat'

/** Tin máy chủ đẩy xuống app qua WebSocket. */
export type LiveMessage =
  | { type: 'message'; message: Message }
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
  /** Vai trò hoặc quyền của chính người này vừa đổi. */
  | { type: 'me' }
  /** Nhịp đều đặn để app biết kết nối còn sống. */
  | { type: 'beat' }
  /** Có thể đã lỡ sự kiện, app cần đồng bộ lại theo số thứ tự. */
  | { type: 'resync' }
