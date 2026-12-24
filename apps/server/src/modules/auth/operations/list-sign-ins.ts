import { Id, SignIn } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findSignIns } from '../sign-ins'

export const listSignIns = defineOperation({
  name: 'auth.listSignIns',
  summary: 'Lịch sử đăng nhập kèm địa chỉ mạng và thiết bị, mới nhất trước',
  kind: 'query',
  input: z.object({
    userId: Id.optional(),
    before: Id.optional().describe('Id của dòng cuối trang trước'),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
  output: z.object({ items: z.array(SignIn) }),
  permission: 'audit.read',
  http: { method: 'GET', path: '/v1/sign-ins' },
  handler: async (ctx, input) => {
    const rows = await findSignIns(ctx.tx, input)
    return { items: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
  },
})
