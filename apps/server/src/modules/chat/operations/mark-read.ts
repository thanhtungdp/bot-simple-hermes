import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { markRead as setRead } from '../conversations.repo'

export const markRead = defineOperation({
  name: 'chat.markRead',
  summary: 'Đánh dấu đã đọc tới một số thứ tự',
  kind: 'mutation',
  input: z.object({ conversationId: Id, seq: z.number().int().min(0) }),
  output: Ok,
  permission: 'chat.read',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/read' },
  handler: async (ctx, input) => {
    await setRead(ctx.tx, { ...input, userId: ctx.userId })
    return OK
  },
})
