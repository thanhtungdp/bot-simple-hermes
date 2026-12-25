import { InlineImage, OK, Ok, Profile } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { replaceAvatar } from '../../../platform/avatars'
import { findActiveUser } from '../users.repo'

export const updateProfile = defineOperation({
  name: 'users.updateProfile',
  summary: 'Đổi tên, chức danh, số điện thoại và ảnh đại diện của chính mình',
  kind: 'mutation',
  input: Profile.partial().extend({ avatar: InlineImage.nullable().optional() }),
  output: Ok,
  permission: null,
  http: { method: 'PATCH', path: '/v1/me' },
  handler: async (ctx, { avatar, ...profile }) => {
    const { storage } = ctx.services
    const user = await findActiveUser(ctx.tx, ctx.userId)
    if (!user) throw notFound('người dùng')
    await replaceAvatar(storage, { from: user.image, to: avatar }, (image) =>
      ctx.tx
        .update(users)
        .set({ ...profile, image, updatedAt: new Date() })
        .where(eq(users.id, user.id)),
    )
    return OK
  },
})
