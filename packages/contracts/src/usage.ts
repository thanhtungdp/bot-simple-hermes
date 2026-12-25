import { z } from 'zod'
import { Id } from './common'

/** Tổng của các lượt bot làm việc. Token và chi phí chỉ tính những lượt máy chủ bot đếm được. */
export const UsageTotals = z.object({
  runs: z.number().int(),
  failed: z.number().int(),
  inputTokens: z.number().int().describe('Gồm cả phần đọc lại từ bộ nhớ đệm.'),
  cachedTokens: z.number().int(),
  outputTokens: z.number().int(),
  costUsd: z.number().describe('Máy chủ bot ước tính. Bằng 0 khi không biết giá.'),
  counted: z.number().int().describe('Số lượt có đếm được token.'),
  averageSeconds: z.number().nullable().describe('Từ lúc bắt đầu tới lúc trả lời xong.'),
})
export type UsageTotals = z.infer<typeof UsageTotals>

export const BotUsage = UsageTotals.extend({ agentId: Id })
export type BotUsage = z.infer<typeof BotUsage>

export const UsageDetail = z.object({
  total: UsageTotals,
  days: z.array(UsageTotals.extend({ day: z.string().describe('Dạng 2026-12-25.') })),
  people: z.array(UsageTotals.extend({ userId: Id.nullable(), name: z.string().nullable() })),
  models: z.array(UsageTotals.extend({ model: z.string().nullable() })),
})
export type UsageDetail = z.infer<typeof UsageDetail>

export const BotModels = z.object({
  provider: z.string().nullable(),
  model: z.string().nullable(),
  providers: z.array(z.object({ id: z.string(), name: z.string(), models: z.array(z.string()) })),
})
export type BotModels = z.infer<typeof BotModels>
