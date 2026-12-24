import { Id, Message } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { searchMessages } from '../search.repo'

const MAX_WORDS = 10

export const search = defineOperation({
  name: 'chat.search',
  summary: 'Tìm tin nhắn theo nội dung hoặc tên file, không cần gõ dấu. Mới nhất trước',
  kind: 'query',
  input: z.object({
    q: z.string().trim().min(2).max(200),
    conversationId: Id.optional().describe('Chỉ tìm trong một cuộc trò chuyện'),
    before: Id.optional().describe('Mã tin cuối của trang trước, để xem tiếp'),
    limit: z.coerce.number().int().min(1).max(50).default(30),
  }),
  output: z.object({ items: z.array(Message) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/search' },
  mcp: { expose: true },
  handler: async ({ tx, userId }, { q, ...input }) => ({
    items: await searchMessages(tx, {
      ...input,
      userId,
      words: q.split(/\s+/).slice(0, MAX_WORDS),
    }),
  }),
})
