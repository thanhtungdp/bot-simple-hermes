import { Id } from '@simple/contracts'
import { createTranslator } from '@simple/i18n'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { sendMail } from '../../mail'
import { findManaged } from '../../users'
import { createResetLink } from '../one-time-links'
import { resetMail } from '../reset-mail'

export const createPasswordLink = defineOperation({
  name: 'auth.createPasswordLink',
  summary: 'Tạo link để một người đặt lại mật khẩu, dùng một lần trong 24 giờ',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: z.object({ url: z.string(), sent: z.boolean() }),
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/accounts/:id/password-link' },
  secretOutput: true,
  handler: async (ctx, { id }) => {
    const user = await findManaged(ctx, id)
    const url = await createResetLink(ctx.tx, ctx.services.config.PUBLIC_URL, id)
    const mail = { to: user.email, ...resetMail(createTranslator(user.locale), url) }
    try {
      return { url, sent: await sendMail(ctx.services, ctx.tx, mail) }
    } catch (error) {
      ctx.log.warn({ code: (error as { code?: string }).code }, 'Chưa gửi được thư')
      return { url, sent: false }
    }
  },
})
