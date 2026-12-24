import { Id, Run } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { recordDecision } from '../control.repo'

export const decide = defineOperation({
  name: 'agents.decide',
  summary: 'Duyệt, từ chối hoặc trả lời câu hỏi của bot',
  kind: 'mutation',
  input: z.object({ id: Id, decision: z.string().trim().min(1).max(4000) }),
  output: Run,
  permission: 'approvals.decide',
  http: { method: 'POST', path: '/v1/approvals/:id/decide' },
  emits: ['approval.decided'],
  handler: async (ctx, { id, decision }) => {
    const { run, approval } = await recordDecision(ctx.tx, { id, decision, userId: ctx.userId })
    await ctx.emit('approval.decided', {
      approvalId: id,
      runId: run.id,
      conversationId: run.conversationId,
      agentId: run.agentId,
      title: approval.title,
      decision,
      decidedBy: ctx.userId,
    })
    return run
  },
})
