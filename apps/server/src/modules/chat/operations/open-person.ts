import { Conversation, Id } from '@simple/contracts'
import { users } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { openPersonConversation } from '../conversations.repo'

export const openPerson = defineOperation({
  name: 'chat.openPerson',
  summary: 'Mở cuộc nhắn riêng với một người, có rồi thì trả về cuộc cũ',
  kind: 'mutation',
  input: z.object({ userId: Id }),
  output: Conversation,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/users/:userId/conversation' },
  mcp: { expose: true },
  handler: async (ctx, { userId }) => {
    if (userId === ctx.userId) throw new AppError('bad_request', 'Không nhắn cho chính mình được')
    const [person] = await ctx.tx
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.disabledAt)))
    if (!person) throw notFound('người dùng')
    return openPersonConversation(ctx.tx, { userId: ctx.userId, person })
  },
})
