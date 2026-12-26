import type {
  Agent,
  BoardItem,
  Colleague,
  Conversation,
  Emoji,
  Message,
  PendingApproval,
  PendingReview,
  Person,
  Quote,
  Run,
  TypingNotice,
} from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import { readLastEmoji } from './last-emoji'
import type { Span } from './span'

/** File người dùng đã chọn. Nội dung nằm riêng trong `OutgoingFiles`, tìm theo `key`. */
export interface LocalFile {
  key: string
  name: string
  mime: string
  size: number
  width: number | null
  height: number | null
  /** Số giây, chỉ có với tin thoại. */
  duration?: number
  /** Có khi đã tải lên xong. */
  uploadedId: string | null
}

export interface PendingMessage {
  clientId: string
  conversationId: string
  threadId: string | null
  topicId?: string | null
  replyTo?: Quote | null
  text: string
  files: LocalFile[]
  createdAt: string
  state: 'waiting' | 'sending' | 'failed'
  /** Lý do máy chủ từ chối. */
  reason: string | null
}

/** Chữ bot đang viết. `start` lớn hơn 0 khi app chỉ bắt được từ giữa chừng. */
export interface LiveText {
  start: number
  text: string
}

/** Nơi đang viết: luồng chính của cuộc trò chuyện, một topic, hoặc một luồng trả lời trong kênh. */
export interface Place {
  conversationId: string
  threadId: string | null
  /** Rỗng là topic chung, hoặc cuộc trò chuyện không chia topic. */
  topicId: string | null
}
export const placeKey = ({ conversationId, threadId, topicId }: Place) =>
  threadId ?? topicId ?? conversationId

export type LinkState = 'connecting' | 'online' | 'offline'

export interface ChatState {
  link: LinkState
  /** Chữ đang gõ ở ô tìm kiếm, giữ lại khi mở một kết quả rồi quay về. */
  search: string
  ready: boolean
  conversations: Conversation[]
  /** Phần bình luận của các dòng dữ liệu đã mở, theo mã. */
  rooms: Record<string, Conversation>
  agents: Agent[]
  messages: Record<string, Message[]>
  /** Phần cuối liền mạch của từng cuộc trò chuyện đã mở. */
  tails: Record<string, Span>
  /** Đoạn riêng của một nơi, theo `placeKey`: tin cũ đang xem, hoặc phần của một topic hay luồng. */
  windows: Record<string, { conversationId: string; span: Span }>
  runs: Record<string, Run[]>
  live: Record<string, LiveText>
  /** Những người đang gõ. */
  typing: TypingNotice[]
  /** Lệnh chờ quản trị duyệt trong cả công ty. Người khác luôn thấy rỗng. */
  approvals: PendingApproval[]
  /** File của bot chờ quản trị duyệt. */
  reviews: PendingReview[]
  /** Danh bạ công ty theo mã người. */
  people: Record<string, Colleague>
  /** Người trong từng kênh đã mở. */
  members: Record<string, Person[]>
  /** Bảng tin của từng cuộc trò chuyện đã mở. */
  board: Record<string, BoardItem[]>
  /** Bản dịch theo `mã tin:ngôn ngữ`. `null` khi đang dịch. */
  translations: Record<string, string | null>
  /** Những cuộc trò chuyện luôn dịch tin nhận được. */
  autoTranslate: string[]
  pending: PendingMessage[]
  /** Bản nháp tìm theo `placeKey`. */
  drafts: Record<string, string>
  draftFiles: Record<string, LocalFile[]>
  /** Tin đang được trích dẫn ở từng ô nhập, tìm theo `placeKey`. */
  quotes: Record<string, Quote | null>
  /** Ô nhập cần đưa con trỏ vào, theo `placeKey`. Mỗi lần yêu cầu là một đối tượng mới. */
  focus: { key: string } | null
  /** Cảm xúc dùng gần nhất. */
  lastEmoji: Emoji
  /** Phần đã tải lên của từng file, từ 0 tới 1. */
  uploads: Record<string, number>
}

export const createChatStore = () =>
  createStore<ChatState>(() => ({
    link: 'connecting',
    search: '',
    ready: false,
    conversations: [],
    rooms: {},
    agents: [],
    messages: {},
    tails: {},
    windows: {},
    runs: {},
    live: {},
    typing: [],
    approvals: [],
    reviews: [],
    people: {},
    members: {},
    board: {},
    translations: {},
    autoTranslate: [],
    pending: [],
    drafts: {},
    draftFiles: {},
    quotes: {},
    focus: null,
    lastEmoji: readLastEmoji(),
    uploads: {},
  }))

export type ChatStore = ReturnType<typeof createChatStore>
