import { Account, Id } from '@simple/contracts'
import { agents, agentUsers } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { findManaged, getAccount } from '../../users'
import { assertCanHandOut, refreshAccess } from '../groups.repo'

export const setAccountAgent = defineOperation({
  name: 'groups.setAgentForAccount',
  summary: 'Cho hoặc thôi cho một người dùng một bot giới hạn',
  kind: 'mutation',
  input: z.object({ id: Id, agentId: Id, allowed: z.boolean() }),
  output: Account,
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/agents' },
  handler: async (ctx, { id, agentId, allowed }) => {
    const { tx } = ctx
    await findManaged(ctx, id)
    await assertCanHandOut(ctx, { permissions: [], agentIds: [agentId] })
    const [agent] = await tx.select().from(agents).where(eq(agents.id, agentId))
    if (!agent) throw notFound('bot')
    if (agent.access === 'everyone') {
      throw new AppError('bad_request', 'Bot này đang mở cho mọi người, hãy giới hạn bot trước')
    }
    if (allowed) await tx.insert(agentUsers).values({ agentId, userId: id }).onConflictDoNothing()
    else {
      await tx
        .delete(agentUsers)
        .where(and(eq(agentUsers.agentId, agentId), eq(agentUsers.userId, id)))
    }
    await refreshAccess(tx, [id])
    return getAccount(ctx, id)
  },
})
