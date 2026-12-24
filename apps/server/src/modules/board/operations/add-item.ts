import { Id, NewBoardItem } from '@simple/contracts'
import { boardItems, messages, type Tx } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { AppError, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { notifyLive } from '../../../platform/live'
import { assertMember } from '../../../platform/membership'

type NewItem = z.output<typeof NewBoardItem>

/** Mỗi loại chỉ giữ đúng những phần của nó. */
function fieldsOf({ kind, text, messageId, options, dueAt }: NewItem) {
  if (kind === 'pin') {
    if (!messageId) throw new AppError('bad_request', 'Chưa chọn tin để ghim')
    return { messageId }
  }
  if (!text) throw new AppError('bad_request', 'Nhập nội dung trước đã')
  if (kind === 'poll') {
    if (!options) throw new AppError('bad_request', 'Bình chọn cần ít nhất hai lựa chọn')
    return { text, options }
  }
  if (kind === 'note') return { text }
  if (!dueAt || Date.parse(dueAt) <= Date.now()) {
    throw new AppError('bad_request', 'Chọn một giờ nhắc sau lúc này')
  }
  return { text, dueAt: new Date(dueAt) }
}

async function assertPinnable(tx: Tx, conversationId: string, messageId: string) {
  const [message] = await tx
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.conversationId, conversationId),
        isNull(messages.erasedAt),
      ),
    )
  if (!message) throw notFound('tin nhắn')
}

export const addItem = defineOperation({
  name: 'board.add',
  summary: 'Ghim tin, thêm ghi chú, tạo bình chọn hoặc hẹn giờ nhắc cả nhóm',
  kind: 'mutation',
  input: NewBoardItem.extend({ conversationId: Id }),
  output: z.object({ id: Id }),
  permission: 'chat.write',
  http: { method: 'POST', path: '/v1/conversations/:conversationId/board' },
  mcp: { expose: true },
  emits: ['board.changed'],
  handler: async ({ tx, userId, emit }, input) => {
    const { conversationId, kind } = input
    await assertMember(tx, conversationId, userId)
    if (input.messageId) await assertPinnable(tx, conversationId, input.messageId)
    const [row] = await tx
      .insert(boardItems)
      .values({ ...fieldsOf(input), conversationId, kind, createdBy: userId })
      .onConflictDoNothing()
      .returning({ id: boardItems.id })
    if (!row) throw new AppError('conflict', 'Tin này đã được ghim')
    await emit('board.changed', { conversationId, itemId: row.id, kind, action: 'added' })
    await notifyLive(tx, { type: 'board', conversationId })
    return row
  },
})
