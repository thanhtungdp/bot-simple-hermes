import { FileInfo, Id } from '@simple/contracts'
import { files } from '@simple/db'
import { and, eq, isNotNull } from 'drizzle-orm'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { readableBy, toFileInfo } from '../files.repo'

export const getFile = defineOperation({
  name: 'files.get',
  summary: 'Thông tin một file trong cuộc trò chuyện đang tham gia',
  kind: 'query',
  input: z.object({ id: Id }),
  output: FileInfo,
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/files/:id' },
  mcp: { expose: true },
  handler: async (ctx, { id }) => {
    const [row] = await ctx.tx
      .select()
      .from(files)
      .where(and(eq(files.id, id), readableBy(ctx), isNotNull(files.readyAt)))
    if (!row) throw notFound('file')
    return toFileInfo(row)
  },
})
