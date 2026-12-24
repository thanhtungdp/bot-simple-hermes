import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { endSessions } from '../../users'
import { LinkToken, Password, replacePassword } from '../credentials'
import { takeLink } from '../one-time-links'

/** Thao tác nội bộ, chỉ route `/auth/reset` gọi được. Mọi thiết bị cũ phải đăng nhập lại. */
export const resetPassword = defineOperation({
  name: 'auth.resetPassword',
  summary: 'Đặt mật khẩu mới từ link',
  kind: 'mutation',
  input: z.object({ token: LinkToken, password: Password }),
  output: Ok,
  permission: null,
  handler: async (ctx, { token, password }) => {
    const link = await takeLink(ctx.tx, 'reset', token)
    if (!link?.userId) throw new AppError('forbidden', 'Link không đúng, đã dùng hoặc đã hết hạn')
    await replacePassword(ctx.tx, link.userId, password)
    await endSessions(ctx.tx, link.userId)
    await notifyLive(ctx.tx, { type: 'access', userId: link.userId })
    return OK
  },
})
