import { Id, Run } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { getOwnRun, requeueRun } from '../control.repo'

export const retryRun = defineOperation({
  name: 'agents.retryRun',
  summary: 'Chạy lại một lượt bị lỗi hoặc đã dừng',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Run,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/runs/:id/retry' },
  handler: async (ctx, { id }) => requeueRun(ctx.tx, await getOwnRun(ctx.tx, id, ctx.userId)),
})
