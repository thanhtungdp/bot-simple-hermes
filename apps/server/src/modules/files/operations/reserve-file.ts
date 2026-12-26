import { FileName, Id, MAX_VOICE_SECONDS } from '@simple/contracts'
import { files } from '@simple/db'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { loadTable } from '../../tables'

const Incoming = z.object({
  name: FileName,
  mime: z.string().max(200),
  size: z.number().int().min(1, 'File rỗng'),
})

async function reserve(
  ctx: OperationContext,
  input: Omit<typeof files.$inferInsert, 'uploadedBy'>,
) {
  const { MAX_FILE_MB } = ctx.services.config
  if (input.size > MAX_FILE_MB * 1024 * 1024) {
    throw new AppError('bad_request', `File lớn hơn ${MAX_FILE_MB} MB`)
  }
  const [row] = await ctx.tx
    .insert(files)
    .values({ ...input, uploadedBy: ctx.principal.userId })
    .returning({ id: files.id })
  if (!row) throw new Error('Không tạo được file')
  return row
}

/** Bước đầu của tải lên: kiểm tra quyền và ghi nhận file trước khi nhận nội dung. */
export const reserveFile = defineOperation({
  name: 'files.upload',
  summary: 'Tải file lên để gửi kèm tin nhắn',
  kind: 'mutation',
  input: Incoming.extend({
    conversationId: Id,
    duration: z.coerce.number().int().min(1).max(MAX_VOICE_SECONDS).optional(),
  }),
  output: z.object({ id: Id }),
  permission: 'chat.write',
  handler: async (ctx, input) => {
    await assertMember(ctx.tx, input.conversationId, ctx.userId)
    return reserve(ctx, input)
  },
})

/** Như trên, cho file sẽ nằm trong ô của một bảng. */
export const reserveTableFile = defineOperation({
  name: 'tables.upload',
  summary: 'Tải file lên để đưa vào ô Tệp đính kèm hoặc Hình ảnh',
  kind: 'mutation',
  input: Incoming.extend({ tableId: Id }),
  output: z.object({ id: Id }),
  permission: 'data.write',
  handler: async (ctx, input) => {
    await loadTable(ctx.tx, ctx.principal, input.tableId, { need: 'edit' })
    return reserve(ctx, input)
  },
})
