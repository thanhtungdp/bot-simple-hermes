import { GrantableRole } from '@simple/contracts'
import { createTranslator } from '@simple/i18n'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { canSendMail, sendMail } from '../../mail'
import { insertInvite } from '../invites.repo'
import { assertCanGrant } from '../manage'
import { findActiveUser } from '../users.repo'

export const invite = defineOperation({
  name: 'users.invite',
  summary: 'Tạo link mời, dùng một lần trong 7 ngày. Link chỉ hiện một lần',
  kind: 'mutation',
  input: z.object({
    label: z.string().trim().max(80).default(''),
    /** Có email và máy chủ đã cài gửi thư thì link được gửi luôn. */
    email: z.email().max(200).toLowerCase().optional(),
    role: GrantableRole,
  }),
  output: z.object({ url: z.string(), sent: z.boolean() }),
  permission: 'users.manage',
  http: { method: 'POST', path: '/v1/invites' },
  secretOutput: true,
  handler: async (ctx, input) => {
    await assertCanGrant(ctx, input.role)
    const email = input.email && (await canSendMail(ctx.tx)) ? input.email : null
    const token = await insertInvite(ctx.tx, { ...input, email, invitedBy: ctx.userId })
    // Đặt sau dấu # để mã không lọt vào log của máy chủ web.
    const url = new URL(`/join#${token}`, ctx.services.config.PUBLIC_URL).href
    const inviter = await findActiveUser(ctx.tx, ctx.userId)
    if (!email || !inviter) return { url, sent: false }
    const t = createTranslator(inviter.locale)
    try {
      const sent = await sendMail(ctx.services, ctx.tx, {
        to: email,
        subject: t('mail.inviteSubject', { name: inviter.name }),
        body: [t('mail.inviteBody', { name: inviter.name }), t('mail.inviteExpires')],
        action: { label: t('mail.inviteAction'), url },
      })
      return { url, sent }
    } catch (error) {
      // Thư hỏng thì người mời vẫn có link để gửi tay.
      ctx.log.warn({ code: (error as { code?: string }).code }, 'Chưa gửi được thư mời')
      return { url, sent: false }
    }
  },
})
