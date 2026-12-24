import { Id, Run } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { getOwnRun, requestStop } from '../control.repo'

export const stopRun = defineOperation({
  name: 'agents.stopRun',
  summary: 'Dừng một lượt bot đang làm hoặc đang chờ',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Run,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/runs/:id/stop' },
  handler: async (ctx, { id }) => requestStop(ctx.tx, await getOwnRun(ctx.tx, id, ctx.userId)),
})
