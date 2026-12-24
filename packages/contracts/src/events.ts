import { z } from 'zod'
import { Message } from './chat'
import { Id } from './common'

/** Các sự kiện nghiệp vụ. Webhook, thời gian thực và nhật ký cùng dùng danh sách này. */
export const EVENT_SCHEMAS = {
  'message.created': Message,
  'conversation.created': z.object({ conversationId: Id, title: z.string() }),
  'webhook.test': z.object({ webhookId: Id }),
} as const

export type EventType = keyof typeof EVENT_SCHEMAS
export type EventPayload<T extends EventType> = z.infer<(typeof EVENT_SCHEMAS)[T]>

export const EVENT_TYPES = Object.keys(EVENT_SCHEMAS) as [EventType, ...EventType[]]
export const EventTypeSchema = z.enum(EVENT_TYPES)
