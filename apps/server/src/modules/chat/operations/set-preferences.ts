import { Conversation, Id } from '@simple/contracts'
import { members } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { getConversation } from '../conversations.repo'

export const setPreferences = defineOperation({
  name: 'chat.setPreferences',
  summary: 'Tắt thông báo hoặc ghim một cuộc trò chuyện, chỉ áp dụng cho chính mình',
  kind: 'mutation',
  input: z.object({ id: Id, muted: z.boolean().optional(), pinned: z.boolean().optional() }),
  output: Conversation,
  permission: 'chat.read',
  http: { method: 'POST', path: '/v1/conversations/:id/preferences' },
  handler: async ({ tx, userId }, { id, ...change }) => {
    if (change.muted === undefined && change.pinned === undefined) {
      throw new AppError('bad_request', 'Chưa chọn gì để đổi')
    }
    await tx
      .update(members)
      .set(change)
      .where(and(eq(members.conversationId, id), eq(members.userId, userId)))
    await notifyConversations(tx, [userId])
    return getConversation(tx, userId, id)
  },
})
