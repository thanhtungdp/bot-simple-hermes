import { z } from 'zod'
import { BoardKind } from './board'
import { Message } from './chat'
import { Id } from './common'
import { Emoji } from './emoji'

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
  'board.changed': z.object({
    conversationId: Id,
    itemId: Id,
    kind: BoardKind,
    action: z.enum(['added', 'removed', 'voted', 'reordered']),
  }),
  'conversation.created': z.object({ conversationId: Id, title: z.string() }),
  'topic.created': z.object({ conversationId: Id, topicId: Id, title: z.string() }),
  'run.completed': RunEvent,
  'run.failed': RunEvent.extend({ error: z.string() }),
  'approval.requested': ApprovalEvent,
  'files.reviewed': z.object({
    messageId: Id,
    conversationId: Id,
    agentId: Id,
    approved: z.boolean(),
    decidedBy: Id,
  }),
  'approval.decided': ApprovalEvent.extend({ decision: z.string(), decidedBy: Id }),
  'records.changed': z.object({
    baseId: Id,
    tableId: Id,
    action: z.enum(['created', 'updated', 'deleted', 'restored']),
    recordIds: z.array(Id),
  }),
  'table.changed': z.object({
    baseId: Id,
    tableId: Id.nullable(),
    action: z.enum(['created', 'updated', 'deleted', 'restored']),
  }),
  'webhook.test': z.object({ webhookId: Id }),
} as const

export type EventType = keyof typeof EVENT_SCHEMAS
export type EventPayload<T extends EventType> = z.infer<(typeof EVENT_SCHEMAS)[T]>

export const EVENT_TYPES = Object.keys(EVENT_SCHEMAS) as [EventType, ...EventType[]]
export const EventTypeSchema = z.enum(EVENT_TYPES)
