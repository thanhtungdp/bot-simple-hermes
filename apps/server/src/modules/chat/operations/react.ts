import { Emoji, Id, Reaction } from '@simple/contracts'
import { messages } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { isMember } from '../../../platform/membership'
import { reactionsOf, setReaction } from '../reactions.repo'

export const react = defineOperation({
  name: 'chat.react',
  summary: 'Thả hoặc gỡ một cảm xúc ở tin nhắn',
  kind: 'mutation',
  input: z.object({ messageId: Id, emoji: Emoji, on: z.boolean().default(true) }),
  output: z.object({ reactions: z.array(Reaction) }),
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/messages/:messageId/reactions' },
  mcp: { expose: true },
  emits: ['message.reacted'],
  handler: async ({ tx, userId, emit }, input) => {
    const { messageId, emoji, on } = input
    const [message] = await tx
      .select({ conversationId: messages.conversationId })
      .from(messages)
      .where(eq(messages.id, messageId))
    if (!message || !(await isMember(tx, message.conversationId, userId))) {
      throw notFound('tin nhắn')
    }
    const { conversationId } = message
    if (await setReaction(tx, { ...input, userId })) {
      await emit('message.reacted', { messageId, conversationId, userId, emoji, added: on })
      await notifyLive(tx, { type: 'reactions', conversationId, messageId })
    }
    return { reactions: (await reactionsOf(tx, [messageId])).get(messageId) ?? [] }
  },
})
