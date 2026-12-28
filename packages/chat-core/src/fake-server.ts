import type { Conversation, Message } from '@simple/contracts'
import { type Api, ApiError, type PageRange } from './api'
import { NetworkError } from './transport'

export const ME = '00000000-0000-7000-8000-000000000001'
export const ROOM = '00000000-0000-7000-8000-000000000002'
export const PLACE = { conversationId: ROOM, threadId: null, topicId: null }

/** Máy chủ giả giữ đúng hai lời hứa của máy chủ thật: số thứ tự liền nhau và chống trùng clientId. */
export function createServer() {
  const messages: Message[] = []
  const uploads: Message['files'] = []
  const state = {
    offline: false,
    loseReply: false,
    refuse: false,
    calls: 0,
    history: null as string | null,
    topicsEnabled: false,
    record: null,
  }
  const post = (
    text: string,
    clientId: string | null = null,
    files: Message['files'] = [],
  ): Message => {
    const existing = clientId && messages.find((m) => m.clientId === clientId)
    if (existing) return existing
    const message: Message = {
      id: crypto.randomUUID(),
      conversationId: ROOM,
      seq: messages.length + 1,
      sender: { kind: 'user', id: ME, name: 'Tôi' },
      text,
      files,
      threadId: null,
      topicId: null,
      replyTo: null,
      mentions: [],
      reactions: [],
      clientId,
      runId: null,
      spoken: false,
      forwardedFrom: null,
      review: null,
      expiresAt: null,
      erased: false,
      createdAt: new Date().toISOString(),
    }
    messages.push(message)
    return message
  }
  const room = (): Conversation => ({
    id: ROOM,
    kind: 'direct',
    title: 'Bot',
    avatar: null,
    agent: null,
    peer: null,
    agents: [],
    memberCount: 1,
    createdBy: ME,
    lastSeq: messages.length,
    lastReadSeq: 0,
    lastMessage: messages.at(-1) ?? null,
    muted: false,
    pinned: false,
    wallpaper: null,
    ttlHours: null,
    look: null,
    topicsEnabled: state.topicsEnabled,
    topics: [],
    record: null,
    createdAt: new Date(0).toISOString(),
  })
  const reach = () => {
    state.calls += 1
    if (state.offline) throw new NetworkError('network')
  }
  const api = {
    conversations: async () => {
      reach()
      return { items: [room()], history: state.history }
    },
    messages: async (_id: string, range: PageRange) => {
      reach()
      const { afterSeq, beforeSeq = Number.POSITIVE_INFINITY, topicId, threadId, limit } = range
      const mine = messages.filter(
        (m) =>
          (!threadId || m.id === threadId || m.threadId === threadId) &&
          (!topicId || (m.topicId ?? 'general') === topicId),
      )
      if (afterSeq !== undefined) {
        return { items: mine.filter((m) => m.seq > afterSeq).slice(0, limit) }
      }
      return { items: mine.filter((m) => m.seq < beforeSeq).slice(-limit) }
    },
    agents: async () => ({ items: [] }),
    people: async () => ({ items: [] }),
    approvals: async () => ({ items: [] }),
    reviews: async () => ({ items: [] }),
    reactions: async () => ({ items: [] }),
    activeRuns: async () => ({ items: [] }),
    runs: async () => ({ items: [] }),
    board: async () => ({ items: [] }),
    sendMessage: async (
      _id: string,
      body: { text: string; clientId: string; fileIds: string[] },
    ) => {
      reach()
      if (state.refuse) throw new ApiError(400, 'bad_request', 'không hợp lệ')
      const message = post(
        body.text,
        body.clientId,
        body.fileIds.flatMap((id) => uploads.find((file) => file.id === id) ?? []),
      )
      if (state.loseReply) throw new NetworkError('network')
      return message
    },
    uploadFile: async (_id: string, file: { name: string; mime: string }, body: Blob) => {
      reach()
      const { name, mime } = file
      const id = crypto.randomUUID()
      uploads.push({
        id,
        name,
        mime,
        size: body.size,
        width: null,
        height: null,
        duration: null,
        hasPreview: false,
      })
      return uploads.at(-1)
    },
    markRead: async () => ({ ok: true }),
  }
  return { state, messages, uploads, post, api: api as unknown as Api }
}
