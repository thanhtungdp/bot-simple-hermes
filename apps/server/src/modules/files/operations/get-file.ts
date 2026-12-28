import { FileInfo, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findReadableFile, toFileInfo } from '../files.repo'

export const getFile = defineOperation({
  name: 'files.get',
  summary: 'Thông tin một file trong cuộc trò chuyện đang tham gia hoặc trong bảng xem được',
  kind: 'query',
  input: z.object({ id: Id }),
  output: FileInfo,
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/files/:id' },
  mcp: { expose: true },
  handler: async (ctx, { id }) => toFileInfo(await findReadableFile(ctx, id)),
})
