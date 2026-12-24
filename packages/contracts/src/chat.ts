import { z } from 'zod'
import { Agent } from './agents'
import { Id, Timestamp } from './common'
import { FileInfo } from './files'
import { MAX_MESSAGE_LENGTH } from './limits'

export const ConversationKind = z.enum(['direct', 'channel'])

export const SenderKind = z.enum(['user', 'agent', 'webhook', 'system'])

export const Message = z.object({
  id: Id,
  conversationId: Id,
  seq: z.number().int().describe('Số thứ tự tăng dần trong cuộc trò chuyện, dùng để đồng bộ.'),
  sender: z.object({ kind: SenderKind, id: Id.nullable(), name: z.string() }),
  text: z.string(),
  files: z.array(FileInfo).default([]),
  clientId: z.string().nullable(),
  runId: Id.nullable(),
  createdAt: Timestamp,
})
export type Message = z.infer<typeof Message>

export const Conversation = z.object({
  id: Id,
  kind: ConversationKind,
  title: z.string(),
  agent: Agent.pick({ id: true, name: true, role: true, color: true, shape: true }).nullable(),
  lastSeq: z.number().int(),
  lastReadSeq: z.number().int(),
  lastMessage: Message.nullable(),
  createdAt: Timestamp,
})
export type Conversation = z.infer<typeof Conversation>

export const MessageText = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH)
