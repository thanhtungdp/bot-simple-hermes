import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyConversations } from '../../../platform/live'
import { assertMember } from '../../../platform/membership'
import { getTopic, saveTopicState } from '../topics.repo'

export const muteTopic = defineOperation({
  name: 'chat.muteTopic',
  summary: 'Tắt hoặc bật thông báo của một topic, chỉ áp dụng cho chính mình',
  kind: 'mutation',
  input: z.object({ id: Id, muted: z.boolean() }),
  output: Ok,
  permission: 'chat.read',
  http: { method: 'POST', path: '/v1/topics/:id/mute' },
  handler: async ({ tx, userId }, { id, muted }) => {
    const { conversationId } = await getTopic(tx, id)
    await assertMember(tx, conversationId, userId)
    await saveTopicState(tx, { topicId: id, userId }, { muted })
    await notifyConversations(tx, [userId])
    return OK
  },
})
