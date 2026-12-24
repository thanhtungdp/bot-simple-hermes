import { OK, Ok, WallpaperId } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

export const setWallpaper = defineOperation({
  name: 'users.setWallpaper',
  summary: 'Đổi hình nền khung chat của chính mình, áp dụng cho mọi nơi chưa chọn riêng',
  kind: 'mutation',
  input: z.object({ wallpaper: WallpaperId }),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/me/wallpaper' },
  handler: async (ctx, { wallpaper }) => {
    await ctx.tx.update(users).set({ wallpaper }).where(eq(users.id, ctx.userId))
    return OK
  },
})
