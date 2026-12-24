import { BoardItem, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findBoard } from '../board.repo'

export const listBoard = defineOperation({
  name: 'board.list',
  summary: 'Tin ghim, ghi chú, bình chọn và nhắc hẹn của một cuộc trò chuyện',
  kind: 'query',
  input: z.object({ conversationId: Id }),
  output: z.object({ items: z.array(BoardItem) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/board' },
  mcp: { expose: true },
  handler: async ({ tx, userId }, { conversationId }) => {
    await assertMember(tx, conversationId, userId)
    return { items: await findBoard(tx, conversationId) }
  },
})
