import { OK, Ok, Reading } from '@simple/contracts'
import { users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { defineOperation } from '../../../kernel/operation'

export const setReading = defineOperation({
  name: 'users.setReading',
  summary: 'Đổi cỡ chữ, kiểu chữ và độ rõ của tin nhắn cho chính mình',
  kind: 'mutation',
  input: Reading,
  output: Ok,
  permission: null,
  http: { method: 'POST', path: '/v1/me/reading' },
  handler: async (ctx, reading) => {
    await ctx.tx.update(users).set({ reading }).where(eq(users.id, ctx.userId))
    return OK
  },
})
