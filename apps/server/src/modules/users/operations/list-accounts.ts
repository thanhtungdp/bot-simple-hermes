import { Account, Invite } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findAccounts } from '../accounts.repo'
import { findInvites } from '../invites.repo'

export const listAccounts = defineOperation({
  name: 'users.listAccounts',
  summary: 'Mọi tài khoản kể cả đã khóa, và các lời mời còn hạn',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Account), invites: z.array(Invite) }),
  permission: 'users.manage',
  http: { method: 'GET', path: '/v1/accounts' },
  handler: async (ctx) => ({
    items: await findAccounts(ctx),
    invites: await findInvites(ctx.tx),
  }),
})
