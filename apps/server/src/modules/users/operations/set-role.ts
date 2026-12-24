import { Account, GrantableRole, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { assertCanGrant, findManaged } from '../manage'
import { updateAccount } from '../users.repo'

export const setRole = defineOperation({
  name: 'users.setRole',
  summary: 'Đổi vai trò của một người',
  kind: 'mutation',
  input: z.object({ id: Id, role: GrantableRole }),
  output: Account,
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/role' },
  handler: async (ctx, { id, role }) => {
    await findManaged(ctx, id)
    await assertCanGrant(ctx, role)
    await notifyLive(ctx.tx, { type: 'access', userId: id })
    return updateAccount(ctx.tx, id, { role })
  },
})
