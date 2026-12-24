import type { Agent, Conversation, Message, Run } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'

export interface PendingMessage {
  clientId: string
  conversationId: string
  text: string
  createdAt: string
  state: 'waiting' | 'sending' | 'failed'
}

/** Chữ bot đang viết. `start` lớn hơn 0 khi app chỉ bắt được từ giữa chừng. */
export interface LiveText {
  start: number
  text: string
}

export type LinkState = 'connecting' | 'online' | 'offline'

export interface ChatState {
  link: LinkState
  ready: boolean
  conversations: Conversation[]
  agents: Agent[]
  messages: Record<string, Message[]>
  reachedStart: Record<string, boolean>
  runs: Record<string, Run[]>
  live: Record<string, LiveText>
  pending: PendingMessage[]
  drafts: Record<string, string>
}

export const createChatStore = () =>
  createStore<ChatState>(() => ({
    link: 'connecting',
    ready: false,
    conversations: [],
    agents: [],
    messages: {},
    reachedStart: {},
    runs: {},
    live: {},
    pending: [],
    drafts: {},
  }))

export type ChatStore = ReturnType<typeof createChatStore>
