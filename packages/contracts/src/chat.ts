import { z } from 'zod'
import { Agent, Approval } from './agents'
import { Id, Timestamp } from './common'
import { FileInfo } from './files'
import { MAX_MESSAGE_LENGTH, REACTIONS } from './limits'
import { Person } from './users'

export const ConversationKind = z.enum(['direct', 'channel'])

export const SenderKind = z.enum(['user', 'agent', 'webhook', 'system'])

export const Mention = z.object({ kind: z.enum(['user', 'agent']), id: Id, name: z.string() })
export type Mention = z.infer<typeof Mention>

export const Emoji = z.enum(REACTIONS)
export type Emoji = z.infer<typeof Emoji>

/** Một cảm xúc và những người đã thả, ai thả trước đứng trước. */
export const Reaction = z.object({ emoji: Emoji, users: z.array(Person) })
export type Reaction = z.infer<typeof Reaction>

export const Message = z.object({
  id: Id,
  conversationId: Id,
  seq: z.number().int().describe('Số thứ tự tăng dần trong cuộc trò chuyện, dùng để đồng bộ.'),
  sender: z.object({ kind: SenderKind, id: Id.nullable(), name: z.string() }),
  text: z.string(),
  files: z.array(FileInfo).default([]),
  threadId: Id.nullable()
    .default(null)
    .describe('Tin mở đầu chủ đề mà tin này trả lời. Chỉ có trong kênh nhóm.'),
  mentions: z.array(Mention).default([]).describe('Những người và bot được gọi bằng @ trong kênh.'),
  reactions: z.array(Reaction).default([]),
  clientId: z.string().nullable(),
  runId: Id.nullable(),
  createdAt: Timestamp,
})
export type Message = z.infer<typeof Message>

export const AgentLook = Agent.pick({ id: true, name: true, role: true, color: true, shape: true })
export type AgentLook = z.infer<typeof AgentLook>

/** Lệnh đang chờ quản trị duyệt, kèm đủ thông tin để quyết định mà không cần mở cuộc trò chuyện. */
export const PendingApproval = Approval.extend({
  runId: Id,
  agent: AgentLook,
  requestedBy: z.string(),
  /** Phần đầu của tin đã giao việc. */
  task: z.string(),
  createdAt: Timestamp,
})
export type PendingApproval = z.infer<typeof PendingApproval>

export const Conversation = z.object({
  id: Id,
  kind: ConversationKind,
  title: z.string(),
  agent: AgentLook.nullable().describe('Bot của cuộc nhắn riêng. Kênh nhóm thì rỗng.'),
  agents: z.array(AgentLook).describe('Mọi bot có mặt ở đây.'),
  memberCount: z.number().int(),
  createdBy: Id.nullable(),
  lastSeq: z.number().int(),
  lastReadSeq: z.number().int(),
  lastMessage: Message.nullable(),
  createdAt: Timestamp,
})
export type Conversation = z.infer<typeof Conversation>

export const ChannelTitle = z.string().trim().min(1).max(120)
export const MessageText = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH)
