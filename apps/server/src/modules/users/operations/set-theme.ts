import { OK, Ok, ThemeId } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

export const setTheme = defineOperation({
  name: 'users.setTheme',
  summary: 'Đổi theme của chính mình',
  kind: 'mutation',
  input: z.object({ theme: ThemeId }),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/me/theme' },
  handler: async (ctx, { theme }) => {
    await ctx.tx.update(users).set({ theme }).where(eq(users.id, ctx.userId))
    return OK
  },
})
