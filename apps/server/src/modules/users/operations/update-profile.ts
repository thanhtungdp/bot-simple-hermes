import { InlineImage, OK, Ok, Profile } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { deleteAvatar, saveAvatar } from '../avatars'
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
    const image = avatar ? await saveAvatar(storage, avatar) : avatar === null ? null : user.image
    await ctx.tx
      .update(users)
      .set({ ...profile, image, updatedAt: new Date() })
      .where(eq(users.id, user.id))
    if (user.image && user.image !== image) await deleteAvatar(storage, user.image)
    return OK
  },
})
