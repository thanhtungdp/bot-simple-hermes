import { Id, OK, Ok } from '@simple/contracts'
import { boardVotes } from '@simple/db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { assertMember } from '../../../platform/membership'
import { getItem } from '../board.repo'

export const vote = defineOperation({
  name: 'board.vote',
  summary: 'Bỏ phiếu, đổi phiếu, hoặc rút phiếu khi để trống lựa chọn',
  kind: 'mutation',
  input: z.object({
    id: Id,
    option: z.number().int().min(0).nullable().describe('Vị trí của lựa chọn, tính từ 0'),
  }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/board/:id/vote' },
  emits: ['board.changed'],
  handler: async ({ tx, userId, emit }, { id, option }) => {
    const { conversationId, kind, options } = await getItem(tx, id)
    await assertMember(tx, conversationId, userId)
    if (option === null) {
      await tx
        .delete(boardVotes)
        .where(and(eq(boardVotes.itemId, id), eq(boardVotes.userId, userId)))
    } else {
      if (!options[option]) throw new AppError('bad_request', 'Không có lựa chọn này')
      await tx
        .insert(boardVotes)
        .values({ itemId: id, userId, option })
        .onConflictDoUpdate({ target: [boardVotes.itemId, boardVotes.userId], set: { option } })
    }
    await emit('board.changed', { conversationId, itemId: id, kind, action: 'voted' })
    await notifyLive(tx, { type: 'board', conversationId })
    return OK
  },
})
