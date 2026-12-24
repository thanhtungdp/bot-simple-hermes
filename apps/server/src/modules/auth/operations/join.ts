import { OK, Ok } from '@simple/contracts'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { createUser, findUserByEmail, takeInvite } from '../../users'
import { addPassword, NewAccount } from '../credentials'

/** Thao tác nội bộ, chỉ route `/auth/join` gọi được. Link mời chính là quyền. */
export const join = defineOperation({
  name: 'auth.join',
  summary: 'Tạo tài khoản từ link mời',
  kind: 'mutation',
  input: NewAccount,
  output: Ok,
  permission: null,
  handler: async (ctx, { token, password, ...profile }) => {
    const invite = await takeInvite(ctx.tx, token)
    if (!invite) throw new AppError('forbidden', 'Link mời không đúng, đã dùng hoặc đã hết hạn')
    // Báo lỗi thì cả giao dịch hủy, nên link mời vẫn còn để thử lại với email khác.
    if (await findUserByEmail(ctx.tx, profile.email)) {
      throw new AppError('conflict', 'Email này đã có tài khoản')
    }
    const user = await createUser(ctx.tx, { ...profile, role: invite.role })
    await addPassword(ctx.tx, user.id, password)
    return OK
  },
})
