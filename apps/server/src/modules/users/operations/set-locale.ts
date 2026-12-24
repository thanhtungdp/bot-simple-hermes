import { OK, Ok } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

export const setLocale = defineOperation({
  name: 'users.setLocale',
  summary: 'Đổi ngôn ngữ của chính mình',
  kind: 'mutation',
  input: z.object({ locale: z.enum(['vi', 'en']) }),
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/me/locale' },
  handler: async (ctx, { locale }) => {
    await ctx.tx.update(users).set({ locale }).where(eq(users.id, ctx.userId))
    return OK
  },
})
