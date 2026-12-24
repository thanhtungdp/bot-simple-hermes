import { z } from 'zod'
import { Id, Timestamp } from './common'

/** Mã để phần mềm khác nhắn tin dưới tên một bot. */
export const BotToken = z.object({
  token: z.string(),
  createdAt: Timestamp,
  lastUsedAt: Timestamp.nullable(),
})
export type BotToken = z.infer<typeof BotToken>

/** Nơi một bot nhắn tới được. `id` chính là `chat_id`. */
export const BotChat = z.object({
  id: Id,
  kind: z.enum(['channel', 'person']),
  title: z.string(),
})
export type BotChat = z.infer<typeof BotChat>
