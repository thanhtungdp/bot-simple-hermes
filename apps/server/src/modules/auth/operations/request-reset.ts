import { OK, Ok } from '@simple/contracts'
import { createTranslator } from '@simple/i18n'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { canSendMail, sendMail } from '../../mail'
import { findUserByEmail } from '../../users'
import { createResetLink } from '../one-time-links'
import { resetMail } from '../reset-mail'

/**
 * Thao tác nội bộ, chỉ route `/auth/forgot` gọi được. Luôn trả lời như nhau và không chờ gửi thư,
 * để người lạ không dò được email nào có tài khoản.
 */
export const requestReset = defineOperation({
  name: 'auth.requestReset',
  summary: 'Gửi link đặt lại mật khẩu tới email của tài khoản',
  kind: 'mutation',
  input: z.object({ email: z.email().max(200).toLowerCase() }),
  output: Ok,
  permission: null,
  handler: async (ctx, { email }) => {
    const { services, log } = ctx
    const user = await findUserByEmail(ctx.tx, email)
    if (!user || user.disabledAt || !(await canSendMail(ctx.tx))) return OK
    const url = await createResetLink(ctx.tx, services.config.PUBLIC_URL, user.id)
    const mail = { to: user.email, ...resetMail(createTranslator(user.locale), url) }
    sendMail(services, services.db, mail).catch((error) =>
      log.warn({ code: error?.code }, 'Chưa gửi được thư đặt lại mật khẩu'),
    )
    return OK
  },
})
