import { Id, Person } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findMembers } from '../channel.repo'

export const listMembers = defineOperation({
  name: 'chat.listMembers',
  summary: 'Những người trong một cuộc trò chuyện',
  kind: 'query',
  input: z.object({ id: Id }),
  output: z.object({ items: z.array(Person) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:id/members' },
  mcp: { expose: true },
  handler: async (ctx, { id }) => {
    await assertMember(ctx.tx, id, ctx.userId)
    return { items: await findMembers(ctx.tx, id) }
  },
})
