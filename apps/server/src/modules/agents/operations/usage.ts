import { BotUsage, Id, USAGE_PERIODS, UsageDetail } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { getAgent } from '../agents.repo'
import { usageOfBot, usageOfBots } from '../usage.repo'

const isTimeZone = (timeZone: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone }))
  } catch {
    return false
  }
}

const period = {
  days: z.coerce
    .number()
    .refine((days) => USAGE_PERIODS.some((item) => item === days), '7, 30 hoặc 90 ngày')
    .default(30)
    .describe('7, 30 hoặc 90 ngày gần nhất, tính cả hôm nay'),
  timeZone: z
    .string()
    .refine(isTimeZone, 'Không có múi giờ này')
    .default('Asia/Ho_Chi_Minh')
    .describe('Múi giờ để chia ngày'),
}

export const listUsage = defineOperation({
  name: 'agents.listUsage',
  summary:
    'Mức sử dụng của từng bot. Bot chưa làm việc trong thời gian này thì không có trong danh sách',
  kind: 'query',
  input: z.object(period),
  output: z.object({ items: z.array(BotUsage) }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agent-usage' },
  handler: async (ctx, input) => ({ items: await usageOfBots(ctx.tx, input) }),
})

export const getUsage = defineOperation({
  name: 'agents.getUsage',
  summary: 'Mức sử dụng của một bot theo ngày, theo người và theo mô hình',
  kind: 'query',
  input: z.object({ id: Id, ...period }),
  output: UsageDetail,
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/agents/:id/usage' },
  handler: async (ctx, { id, ...input }) => {
    await getAgent(ctx.tx, id)
    return usageOfBot(ctx.tx, id, input)
  },
})
