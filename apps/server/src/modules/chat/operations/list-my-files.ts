import { Id, SharedFile, SharedFilter } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findSharedFiles } from '../shared.repo'

export const listMyFiles = defineOperation({
  name: 'chat.listMyFiles',
  summary:
    'Ảnh và video (kind là image), hoặc các file còn lại trong mọi cuộc trò chuyện đang tham gia, mới nhất trước',
  kind: 'query',
  input: SharedFilter.extend({
    kind: z.enum(['image', 'file']),
    before: Id.optional().describe('Mã của file cuối ở trang trước'),
    limit: z.coerce.number().int().min(1).max(100).default(48),
  }),
  output: z.object({ items: z.array(SharedFile) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/files' },
  mcp: { expose: true },
  handler: async ({ tx, userId }, input) => ({
    items: await findSharedFiles(tx, { ...input, userId }),
  }),
})
