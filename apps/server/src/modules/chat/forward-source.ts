import type { Message } from '@simple/contracts'
import { messages } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { assertMember } from '../../platform/membership'
import { filesOfMessages, findReadableFile } from '../files'
import { isErased } from './quotes.repo'

interface Source {
  text: string
  fileIds: string[]
  /** Trống khi file lấy từ mục Dữ liệu: người chuyển là người gửi. */
  from: Message['forwardedFrom']
}

/** Nội dung sẽ được chuyển, sau khi chắc chắn người chuyển đang xem được nó. */
export async function sourceOf(
  ctx: OperationContext,
  wanted: { messageId?: string | undefined; fileId?: string | undefined },
): Promise<Source> {
  const file = wanted.fileId ? await findReadableFile(ctx, wanted.fileId) : undefined
  const messageId = file ? file.messageId : wanted.messageId
  if (!messageId) {
    // File vừa tải lên mà chưa gửi thì chưa thuộc về đâu.
    if (!file?.tableId) throw notFound('file')
    return { text: '', fileIds: [file.id], from: null }
  }
  const [row] = await ctx.tx.select().from(messages).where(eq(messages.id, messageId))
  if (!row) throw notFound('tin nhắn')
  await assertMember(ctx.tx, row.conversationId, ctx.userId)
  if (isErased(row)) throw new AppError('bad_request', 'Tin này đã tự xóa')
  if (row.reviewStatus && row.reviewStatus !== 'approved') {
    throw new AppError('forbidden', 'File của bot chưa được duyệt nên chưa chuyển tiếp được')
  }
  const from = row.forwardedFrom ?? {
    kind: row.senderKind,
    id: row.senderId,
    name: row.senderName,
  }
  if (file) return { text: '', fileIds: [file.id], from }
  const files = (await filesOfMessages(ctx.tx, [row.id])).get(row.id) ?? []
  return { text: row.text, fileIds: files.map(({ id }) => id), from }
}
