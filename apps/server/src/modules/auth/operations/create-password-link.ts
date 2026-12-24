import { Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findManaged } from '../../users'
import { createResetLink } from '../one-time-links'

export const createPasswordLink = defineOperation({
  name: 'auth.createPasswordLink',
  summary: 'Tạo link để một người đặt lại mật khẩu, dùng một lần trong 24 giờ',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: z.object({ url: z.string() }),
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/password-link' },
  secretOutput: true,
  handler: async (ctx, { id }) => {
    await findManaged(ctx, id)
    return { url: await createResetLink(ctx.tx, ctx.services.config.PUBLIC_URL, id) }
  },
})
