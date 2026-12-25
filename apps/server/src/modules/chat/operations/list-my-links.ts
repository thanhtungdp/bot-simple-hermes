import { Id, SharedFilter, SharedLink } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findLinks } from '../shared.repo'

export const listMyLinks = defineOperation({
  name: 'chat.listMyLinks',
  summary: 'Các link trong mọi cuộc trò chuyện đang tham gia, mới nhất trước',
  kind: 'query',
  input: SharedFilter.extend({
    before: Id.optional().describe('Mã của tin cuối ở trang trước'),
    limit: z.coerce.number().int().min(1).max(100).default(48).describe('Số tin có link'),
  }),
  output: z.object({ items: z.array(SharedLink) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/links' },
  mcp: { expose: true },
  handler: async ({ tx, userId }, input) => ({ items: await findLinks(tx, { ...input, userId }) }),
})
