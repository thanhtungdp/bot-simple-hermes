import { Run } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findActiveRunsOf } from '../runs.repo'

export const listActiveRuns = defineOperation({
  name: 'agents.listActiveRuns',
  summary: 'Các lượt chưa xong trong mọi cuộc trò chuyện của bạn, gồm cả lượt đang chờ duyệt',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Run) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/runs/active' },
  handler: async (ctx) => ({ items: await findActiveRunsOf(ctx.tx, ctx.userId) }),
})
