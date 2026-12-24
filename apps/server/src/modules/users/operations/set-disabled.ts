import { Account, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { updateAccount } from '../accounts.repo'
import { findManaged } from '../manage'
import { endSessions } from '../users.repo'

export const setDisabled = defineOperation({
  name: 'users.setDisabled',
  summary: 'Khóa hoặc mở lại tài khoản. Khóa thì mọi thiết bị và khóa API mất hiệu lực ngay',
  kind: 'mutation',
  input: z.object({ id: Id, disabled: z.boolean() }),
  output: Account,
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/disabled' },
  handler: async (ctx, { id, disabled }) => {
    await findManaged(ctx, id)
    if (disabled) await endSessions(ctx.tx, id)
    await notifyLive(ctx.tx, { type: 'access', userId: id })
    return updateAccount(ctx, id, { disabledAt: disabled ? new Date() : null })
  },
})
