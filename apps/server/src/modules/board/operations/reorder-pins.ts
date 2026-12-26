import { Id, MAX_BOARD_ITEMS, OK, Ok } from '@simple/contracts'
import { boardItems } from '@simple/db'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { assertMember } from '../../../platform/membership'

export const reorderPins = defineOperation({
  name: 'board.reorder',
  summary: 'Sắp xếp lại các tin ghim của một cuộc trò chuyện',
  kind: 'mutation',
  input: z.object({
    conversationId: Id,
    ids: z
      .array(Id)
      .min(1)
      .max(MAX_BOARD_ITEMS)
      .describe('Các mục ghim theo thứ tự mới. Mục không có trong này nằm trên cùng.'),
  }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/board/order' },
  mcp: { expose: true },
  emits: ['board.changed'],
  handler: async ({ tx, userId, emit }, { conversationId, ids }) => {
    await assertMember(tx, conversationId, userId)
    // Có người vừa bỏ ghim thì mục đó không còn, các mục khác vẫn đúng chỗ.
    const moved = await tx
      .update(boardItems)
      .set({ position: sql`array_position(${sql.param(ids)}::uuid[], ${boardItems.id})` })
      .where(and(eq(boardItems.conversationId, conversationId), eq(boardItems.kind, 'pin')))
      .returning({ id: boardItems.id })
    const first = moved.find(({ id }) => id === ids[0]) ?? moved[0]
    if (!first) return OK
    await emit('board.changed', {
      conversationId,
      itemId: first.id,
      kind: 'pin',
      action: 'reordered',
    })
    await notifyLive(tx, { type: 'board', conversationId })
    return OK
  },
})
