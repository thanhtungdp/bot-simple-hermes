import { AuditEntry, AuditSource, Id } from '@simple/contracts'
import { auditLog } from '@simple/db'
import { and, desc, eq, lt } from 'drizzle-orm'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

export const listAudit = defineOperation({
  name: 'audit.list',
  summary: 'Nhật ký thao tác, mới nhất trước',
  kind: 'query',
  input: z.object({
    operation: z.string().max(100).optional(),
    source: AuditSource.optional(),
    userId: Id.optional(),
    before: Id.optional().describe('Id của dòng cuối trang trước'),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
  output: z.object({ items: z.array(AuditEntry) }),
  permission: 'audit.read',
  http: { method: 'GET', path: '/v1/audit' },
  handler: async (ctx, input) => {
    const rows = await ctx.tx
      .select()
      .from(auditLog)
      .where(
        and(
          input.operation ? eq(auditLog.operation, input.operation) : undefined,
          input.source ? eq(auditLog.source, input.source) : undefined,
          input.userId ? eq(auditLog.userId, input.userId) : undefined,
          input.before ? lt(auditLog.id, input.before) : undefined,
        ),
      )
      .orderBy(desc(auditLog.id))
      .limit(input.limit)
    return { items: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
  },
})
