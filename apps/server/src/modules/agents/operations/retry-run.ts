import { Id, Run } from '@simple/contracts'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { usableAgents } from '../../../platform/agent-access'
import { getOwnRun, requeueRun } from '../control.repo'

export const retryRun = defineOperation({
  name: 'agents.retryRun',
  summary: 'Chạy lại một lượt bị lỗi hoặc đã dừng',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Run,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/runs/:id/retry' },
  handler: async (ctx, { id }) => {
    const run = await getOwnRun(ctx.tx, id, ctx.userId)
    // Lượt chạy lại vẫn mang tên và quyền của người đã giao việc.
    if (run.requestedBy !== ctx.userId) {
      throw new AppError('forbidden', 'Chỉ người giao việc chạy lại được')
    }
    const usable = await usableAgents(ctx.tx, ctx.userId)
    if (!usable.some((agent) => agent.id === run.agentId)) throw notFound('bot')
    return requeueRun(ctx.tx, run)
  },
})
