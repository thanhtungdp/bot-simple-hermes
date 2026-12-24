import { Id, OK, Ok } from '@simple/contracts'
import { boardItems } from '@simple/db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { assertMember } from '../../../platform/membership'
import { getItem } from '../board.repo'

export const removeItem = defineOperation({
  name: 'board.remove',
  summary: 'Bỏ ghim, hoặc xóa ghi chú, bình chọn, nhắc hẹn của mình',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: Ok,
  permission: 'chat.write',
  http: { method: 'DELETE', path: '/v1/board/:id' },
  emits: ['board.changed'],
  handler: async ({ tx, userId, principal, emit }, { id }) => {
    const { conversationId, kind, createdBy } = await getItem(tx, id)
    await assertMember(tx, conversationId, userId)
    // Tin ghim là của chung nên ai cũng bỏ được. Phần còn lại là của người viết.
    if (kind !== 'pin' && createdBy !== userId && !principal.permissions.has('users.manage')) {
      throw new AppError('forbidden', 'Chỉ người tạo hoặc quản trị xóa được mục này')
    }
    await tx.delete(boardItems).where(eq(boardItems.id, id))
    await emit('board.changed', { conversationId, itemId: id, kind, action: 'removed' })
    await notifyLive(tx, { type: 'board', conversationId })
    return OK
  },
})
