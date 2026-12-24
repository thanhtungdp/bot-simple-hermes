import { Id, Run } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findRuns } from '../runs.repo'

export const listRuns = defineOperation({
  name: 'agents.listRuns',
  summary: 'Các lượt bot làm việc trong một cuộc trò chuyện, cũ trước mới sau',
  kind: 'query',
  input: z.object({
    conversationId: Id,
    active: z.stringbool().default(false).describe('Chỉ lấy lượt chưa xong'),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  }),
  output: z.object({ items: z.array(Run) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/runs' },
  handler: async (ctx, input) => {
    await assertMember(ctx.tx, input.conversationId, ctx.userId)
    return { items: await findRuns(ctx.tx, input) }
  },
})
