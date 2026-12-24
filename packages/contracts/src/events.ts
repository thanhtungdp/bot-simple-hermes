import { z } from 'zod'
import { Emoji, Message } from './chat'
import { Id } from './common'

const RunEvent = z.object({ runId: Id, conversationId: Id, agentId: Id })
const ApprovalEvent = RunEvent.extend({ approvalId: Id, title: z.string() })

/** Các sự kiện nghiệp vụ. Webhook, thời gian thực và nhật ký cùng dùng danh sách này. */
export const EVENT_SCHEMAS = {
  'message.created': Message,
  'message.reacted': z.object({
    messageId: Id,
    conversationId: Id,
    userId: Id,
    emoji: Emoji,
    added: z.boolean(),
  }),
  'conversation.created': z.object({ conversationId: Id, title: z.string() }),
  'run.completed': RunEvent,
  'run.failed': RunEvent.extend({ error: z.string() }),
  'approval.requested': ApprovalEvent,
  'approval.decided': ApprovalEvent.extend({ decision: z.string(), decidedBy: Id }),
  'webhook.test': z.object({ webhookId: Id }),
} as const

export type EventType = keyof typeof EVENT_SCHEMAS
export type EventPayload<T extends EventType> = z.infer<(typeof EVENT_SCHEMAS)[T]>

export const EVENT_TYPES = Object.keys(EVENT_SCHEMAS) as [EventType, ...EventType[]]
export const EventTypeSchema = z.enum(EVENT_TYPES)
