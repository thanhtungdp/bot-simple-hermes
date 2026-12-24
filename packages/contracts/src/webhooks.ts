import { z } from 'zod'
import { Id, Timestamp } from './common'
import { EventTypeSchema } from './events'

export const Webhook = z.object({
  id: Id,
  name: z.string(),
  url: z.string(),
  events: z.array(EventTypeSchema),
  enabled: z.boolean(),
  disabledReason: z.string().nullable(),
  createdAt: Timestamp,
})
export type Webhook = z.infer<typeof Webhook>

export const DeliveryStatus = z.enum(['pending', 'delivered', 'failed'])

export const WebhookDelivery = z.object({
  id: Id,
  webhookId: Id,
  eventId: Id,
  eventType: z.string(),
  status: DeliveryStatus,
  attempts: z.number().int(),
  lastStatusCode: z.number().int().nullable(),
  lastError: z.string().nullable(),
  nextAttemptAt: Timestamp.nullable(),
  deliveredAt: Timestamp.nullable(),
  createdAt: Timestamp,
})
export type WebhookDelivery = z.infer<typeof WebhookDelivery>

export const InboundHook = z.object({
  id: Id,
  conversationId: Id,
  name: z.string(),
  revokedAt: Timestamp.nullable(),
  createdAt: Timestamp,
})
export type InboundHook = z.infer<typeof InboundHook>
