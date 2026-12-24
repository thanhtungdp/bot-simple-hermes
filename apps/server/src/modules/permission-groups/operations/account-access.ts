import { Access, Id } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { usableAgents } from '../../../platform/agent-access'
import { permissionsOf } from '../../../platform/permissions'
import { findActiveUser } from '../../users'

export const accountAccess = defineOperation({
  name: 'groups.accountAccess',
  summary: 'Quyền thật sự của một người và các bot họ dùng được, để xem thử app như họ',
  kind: 'query',
  input: z.object({ id: Id }),
  output: Access,
  permission: 'users.manage',
  http: { method: 'GET', path: '/v1/accounts/:id/access' },
  handler: async ({ tx }, { id }) => {
    const user = await findActiveUser(tx, id)
    if (!user) throw notFound('người dùng')
    const bots = await usableAgents(tx, id)
    return {
      permissions: [...(await permissionsOf(tx, user))],
      agentIds: bots.map((agent) => agent.id),
    }
  },
})
