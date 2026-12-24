import { Id, Reaction } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { reactionsBetween } from '../reactions.repo'

export const listReactions = defineOperation({
  name: 'chat.listReactions',
  summary: 'Cảm xúc của các tin trong một khoảng số thứ tự, để đồng bộ lại sau khi mất mạng',
  kind: 'query',
  input: z.object({
    conversationId: Id,
    fromSeq: z.coerce.number().int().min(0).default(0),
    toSeq: z.coerce.number().int().min(0).optional(),
  }),
  output: z.object({
    items: z.array(z.object({ messageId: Id, reactions: z.array(Reaction) })),
  }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/reactions' },
  handler: async ({ tx, userId }, input) => {
    await assertMember(tx, input.conversationId, userId)
    const found = await reactionsBetween(tx, input)
    return { items: [...found].map(([messageId, reactions]) => ({ messageId, reactions })) }
  },
})
