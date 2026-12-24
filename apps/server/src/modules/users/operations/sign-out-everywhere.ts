import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { findManaged } from '../manage'
import { endSessions } from '../users.repo'

export const signOutEverywhere = defineOperation({
  name: 'users.signOutEverywhere',
  summary: 'Đăng xuất một người khỏi mọi thiết bị. Khóa API của họ vẫn dùng được',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/sign-out' },
  handler: async (ctx, { id }) => {
    await findManaged(ctx, id)
    await endSessions(ctx.tx, id)
    await notifyLive(ctx.tx, { type: 'access', userId: id })
    return OK
  },
})
