import type { Run } from './agents'
import type { Message } from './chat'

/** Tin máy chủ đẩy xuống app qua WebSocket. */
export type LiveMessage =
  | { type: 'message'; message: Message }
  | { type: 'run'; run: Run }
  | { type: 'text'; conversationId: string; runId: string; offset: number; delta: string }
  /** Có thể đã lỡ sự kiện, app cần đồng bộ lại theo số thứ tự. */
  | { type: 'resync' }
