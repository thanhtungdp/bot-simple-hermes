import { Id, SharedFilter, SharedLink } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { assertMember } from '../../../platform/membership'
import { findLinks } from '../shared.repo'

export const listLinks = defineOperation({
  name: 'chat.listLinks',
  summary: 'Các link đã gửi trong một cuộc trò chuyện, mới nhất trước',
  kind: 'query',
  input: SharedFilter.extend({
    conversationId: Id,
    before: Id.optional().describe('Mã của tin cuối ở trang trước'),
    limit: z.coerce.number().int().min(1).max(100).default(24).describe('Số tin có link'),
  }),
  output: z.object({ items: z.array(SharedLink) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/conversations/:conversationId/links' },
  mcp: { expose: true },
  handler: async ({ tx, userId }, input) => {
    await assertMember(tx, input.conversationId, userId)
    return { items: await findLinks(tx, { ...input, userId }) }
  },
})
