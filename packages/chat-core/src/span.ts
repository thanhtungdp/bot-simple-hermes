import type { Message } from '@simple/contracts'
import { type ChatState, type Place, placeKey } from './chat-store'

/**
 * Đoạn tin đã có đủ trên máy của một nơi. Nhóm lâu năm có hàng trăm nghìn tin, nên app chỉ giữ phần
 * cuối và những đoạn đang xem, ở giữa có thể hở.
 */
export interface Span {
  from: number
  /** Rỗng là đủ tới tin mới nhất và tin mới sẽ tự nối vào. */
  to: number | null
  /** Phía trước không còn tin nào. */
  start: boolean
}

type Spans = Pick<ChatState, 'tails' | 'windows'>

/** Nơi nào chưa có đoạn riêng thì dùng phần cuối chung của cuộc trò chuyện. */
export const spanOf = ({ tails, windows }: Spans, place: Place): Span | undefined =>
  windows[placeKey(place)]?.span ?? tails[place.conversationId]

export const covers = (span: Span | undefined, seq: number) =>
  span !== undefined && (span.start || span.from <= seq) && (span.to === null || seq <= span.to)

/** Tin của cuộc trò chuyện nằm trong đoạn này, xếp theo số thứ tự. */
export function within(messages: Message[], span: Span | undefined): Message[] {
  if (!span) return []
  const { from, to } = span
  const first = messages.findIndex(({ seq }) => seq >= from)
  if (first < 0) return []
  if (first === 0 && to === null) return messages
  const end = to === null ? -1 : messages.findIndex(({ seq }) => seq > to)
  return messages.slice(first, end < 0 ? undefined : end)
}

/** Đoạn ban đầu, dựng từ những tin cuối đã lưu trên máy. */
export const firstSpan = ([first]: Message[]): Span | undefined =>
  first && { from: first.seq, to: null, start: first.seq === 1 }

/** Nơi chưa có tin nào. */
export const EMPTY: Span = { from: 0, to: null, start: true }
