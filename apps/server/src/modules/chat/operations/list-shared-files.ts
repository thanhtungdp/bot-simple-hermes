import { Id, SharedFile, SharedFilter } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findSharedFiles } from '../shared.repo'

export const listSharedFiles = defineOperation({
  name: 'chat.listFiles',
  summary:
    'Ảnh và video (kind là image), hoặc các file còn lại đã gửi trong một cuộc trò chuyện, mới nhất trước',
  kind: 'query',
  input: SharedFilter.extend({
    conversationId: Id,
    kind: z.enum(['image', 'file']),
    before: Id.optional().describe('Mã của file cuối ở trang trước'),
    limit: z.coerce.number().int().min(1).max(100).default(24),
  }),
  output: z.object({ items: z.array(SharedFile) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/files' },
  mcp: { expose: true },
  handler: async ({ tx, userId }, input) => {
    await assertMember(tx, input.conversationId, userId)
    return { items: await findSharedFiles(tx, { ...input, userId }) }
  },
})
