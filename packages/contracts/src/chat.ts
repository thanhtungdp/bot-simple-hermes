import { z } from 'zod'
import { Id, Timestamp } from './common'

export const MAX_MESSAGE_LENGTH = 20_000

export const ConversationKind = z.enum(['direct', 'channel'])

export const Conversation = z.object({
  id: Id,
  kind: ConversationKind,
  title: z.string(),
  lastSeq: z.number().int(),
  createdAt: Timestamp,
})
export type Conversation = z.infer<typeof Conversation>

export const SenderKind = z.enum(['user', 'agent', 'webhook', 'system'])

export const Message = z.object({
  id: Id,
  conversationId: Id,
  seq: z.number().int().describe('Số thứ tự tăng dần trong cuộc trò chuyện, dùng để đồng bộ.'),
  sender: z.object({ kind: SenderKind, id: Id.nullable(), name: z.string() }),
  text: z.string(),
  clientId: z.string().nullable(),
  createdAt: Timestamp,
})
export type Message = z.infer<typeof Message>

export const MessageText = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH)
