import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { deleteInvite } from '../invites.repo'

export const revokeInvite = defineOperation({
  name: 'users.revokeInvite',
  summary: 'Thu hồi một lời mời chưa dùng',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'users.manage',
  http: { method: 'DELETE', path: '/v1/invites/:id' },
  handler: async (ctx, { id }) => {
    if (!(await deleteInvite(ctx.tx, id))) throw notFound('lời mời')
    return OK
  },
})
