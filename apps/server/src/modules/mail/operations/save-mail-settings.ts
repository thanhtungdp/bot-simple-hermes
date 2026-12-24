import { MailSettings, OK, Ok } from '@simple/contracts'
import { users } from '@simple/db'
import { createTranslator } from '@simple/i18n'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { readSetting, writeSetting } from '../../../platform/settings'
import { deliver, senderName } from '../mailer'

export const saveMailSettings = defineOperation({
  name: 'mail.save',
  summary: 'Lưu máy chủ gửi thư sau khi gửi được một thư thử tới người đang gọi',
  kind: 'mutation',
  input: MailSettings.extend({
    /** Bỏ trống thì giữ mật khẩu đang lưu. */
    password: z.string().max(500).optional(),
  }),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'POST', path: '/v1/mail' },
  handler: async (ctx, { password, ...settings }) => {
    const [user] = await ctx.tx.select().from(users).where(eq(users.id, ctx.userId))
    if (!user) throw notFound('người dùng')
    const current = await readSetting(ctx.tx, 'mail')
    // Đổi máy chủ mà giữ mật khẩu cũ là gửi mật khẩu đó tới một nơi khác.
    if (!password && current?.password && current.host !== settings.host) {
      throw new AppError('bad_request', 'Đổi máy chủ gửi thư thì cần nhập lại mật khẩu')
    }
    const config = {
      ...settings,
      password: password ? ctx.services.secrets.seal(password) : (current?.password ?? null),
    }
    const t = createTranslator(user.locale)
    try {
      await deliver(ctx.services, config, await senderName(ctx.tx), {
        to: user.email,
        subject: t('mail.testSubject'),
        body: [t('mail.testBody')],
      })
    } catch (error) {
      ctx.log.warn({ code: (error as { code?: string }).code }, 'Gửi thư thử không được')
      throw new AppError('bad_request', t(reasonOf(error)))
    }
    await writeSetting(ctx.tx, 'mail', config)
    return OK
  },
})

const reasonOf = (error: unknown) => {
  const { code } = error as { code?: string }
  if (code === 'EAUTH') return 'mail.wrongPassword' as const
  if (code === 'EENVELOPE' || code === 'EMESSAGE') return 'mail.refused' as const
  return 'mail.unreachable' as const
}
