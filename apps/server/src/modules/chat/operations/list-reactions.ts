import { Id, Reaction } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { reactionsSince } from '../reactions.repo'

export const listReactions = defineOperation({
  name: 'chat.listReactions',
  summary: 'Cảm xúc của mọi tin từ một số thứ tự trở đi, để đồng bộ lại sau khi mất mạng',
  kind: 'query',
  input: z.object({ conversationId: Id, fromSeq: z.coerce.number().int().min(0).default(0) }),
  output: z.object({
    items: z.array(z.object({ messageId: Id, reactions: z.array(Reaction) })),
  }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/reactions' },
  handler: async ({ tx, userId }, { conversationId, fromSeq }) => {
    await assertMember(tx, conversationId, userId)
    const found = await reactionsSince(tx, conversationId, fromSeq)
    return { items: [...found].map(([messageId, reactions]) => ({ messageId, reactions })) }
  },
})
