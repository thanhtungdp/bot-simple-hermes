import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { assertMember } from '../../../platform/membership'
import { assertThread } from '../channel.repo'

/** Không ghi gì vào cơ sở dữ liệu nên khai báo là `query`, để nhật ký không đầy các lần gõ phím. */
export const announceTyping = defineOperation({
  name: 'chat.announceTyping',
  summary: 'Báo cho người trong cuộc trò chuyện biết mình đang gõ. Tự hết sau vài giây',
  kind: 'query',
  input: z.object({
    conversationId: Id,
    threadId: Id.nullable().default(null),
    topicId: Id.nullable().default(null),
  }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/typing' },
  handler: async ({ tx, userId, principal }, { conversationId, threadId, topicId }) => {
    await assertMember(tx, conversationId, userId)
    await notifyLive(tx, {
      type: 'typing',
      conversationId,
      threadId,
      topicId: threadId ? await assertThread(tx, conversationId, threadId) : topicId,
      user: { id: userId, name: principal.name },
    })
    return OK
  },
})
