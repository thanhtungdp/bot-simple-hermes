import type {
  Agent,
  BoardItem,
  Colleague,
  Conversation,
  Message,
  PendingApproval,
  PendingReview,
  Person,
  Run,
} from '@simple/contracts'
import { createStore } from 'zustand/vanilla'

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

/** Nơi đang viết: luồng chính của cuộc trò chuyện, hoặc một chủ đề trong kênh. */
export interface Place {
  conversationId: string
  threadId: string | null
}
export const placeKey = ({ conversationId, threadId }: Place) => threadId ?? conversationId

export type LinkState = 'connecting' | 'online' | 'offline'

export interface ChatState {
  link: LinkState
  /** Chữ đang gõ ở ô tìm kiếm, giữ lại khi mở một kết quả rồi quay về. */
  search: string
  ready: boolean
  conversations: Conversation[]
  agents: Agent[]
  messages: Record<string, Message[]>
  reachedStart: Record<string, boolean>
  runs: Record<string, Run[]>
  live: Record<string, LiveText>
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
  /** Phần đã tải lên của từng file, từ 0 tới 1. */
  uploads: Record<string, number>
}

export const createChatStore = () =>
  createStore<ChatState>(() => ({
    link: 'connecting',
    search: '',
    ready: false,
    conversations: [],
    agents: [],
    messages: {},
    reachedStart: {},
    runs: {},
    live: {},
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
    uploads: {},
  }))

export type ChatStore = ReturnType<typeof createChatStore>
