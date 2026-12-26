import { FileInfo, Id } from '@simple/contracts'
import { files } from '@simple/db'
import { and, eq, isNotNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { readableBy, readableInTables, toFileInfo } from '../files.repo'

export const getFile = defineOperation({
  name: 'files.get',
  summary: 'Thông tin một file trong cuộc trò chuyện đang tham gia hoặc trong bảng xem được',
  kind: 'query',
  input: z.object({ id: Id }),
  output: FileInfo,
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/files/:id' },
  mcp: { expose: true },
  handler: async (ctx, { id }) => {
    const readable = or(readableBy(ctx), await readableInTables(ctx))
    if (!readable) throw notFound('file')
    const [row] = await ctx.tx
      .select()
      .from(files)
      .where(and(eq(files.id, id), readable, isNotNull(files.readyAt)))
    if (!row) throw notFound('file')
    return toFileInfo(row)
  },
})
