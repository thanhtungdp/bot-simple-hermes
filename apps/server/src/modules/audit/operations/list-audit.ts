import { AuditEntry, AuditSource, Id } from '@simple/contracts'
import { agents, auditLog, permissionGroups, users } from '@simple/db'
import { and, desc, eq, getTableColumns, inArray, lt, not, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

/** Việc hằng ngày của mỗi người, không phải thay đổi về người, quyền, bot hay hệ thống. */
const DAILY_MODULES = '^(chat|voice|files|board|notifications)\\.'
const DAILY = [
  'users.setLocale',
  'users.setTheme',
  'users.setReading',
  'users.setWallpaper',
  'agents.openConversation',
  'agents.stopRun',
  'agents.retryRun',
  'botApi.openChat',
  'botApi.sendMessage',
  'inboundHooks.receive',
]

export const listAudit = defineOperation({
  name: 'audit.list',
  summary: 'Nhật ký thao tác, mới nhất trước. Không chứa nội dung tin nhắn',
  kind: 'query',
  input: z.object({
    operation: z.string().max(100).optional(),
    source: AuditSource.optional(),
    userId: Id.optional(),
    area: z
      .enum(['all', 'admin'])
      .default('all')
      .describe('`admin`: bỏ việc nhắn tin hằng ngày, vẫn giữ thao tác bị từ chối.'),
    before: Id.optional().describe('Id của dòng cuối trang trước'),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
  output: z.object({ items: z.array(AuditEntry) }),
  permission: 'audit.read',
  http: { method: 'GET', path: '/v1/audit' },
  handler: async (ctx, input) => {
    const target = alias(users, 'target')
    const daily = or(
      sql`${auditLog.operation} ~ ${DAILY_MODULES}`,
      inArray(auditLog.operation, DAILY),
    )
    const rows = await ctx.tx
      .select({
        ...getTableColumns(auditLog),
        userName: users.name,
        targetName: sql<
          string | null
        >`coalesce(${target.name}, ${agents.name}, ${permissionGroups.name})`,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.userId))
      .leftJoin(target, eq(target.id, auditLog.targetId))
      .leftJoin(agents, eq(agents.id, auditLog.targetId))
      .leftJoin(permissionGroups, eq(permissionGroups.id, auditLog.targetId))
      .where(
        and(
          input.operation ? eq(auditLog.operation, input.operation) : undefined,
          input.source ? eq(auditLog.source, input.source) : undefined,
          input.userId ? eq(auditLog.userId, input.userId) : undefined,
          input.area === 'admin' && daily
            ? or(eq(auditLog.outcome, 'denied'), not(daily))
            : undefined,
          input.before ? lt(auditLog.id, input.before) : undefined,
        ),
      )
      .orderBy(desc(auditLog.id))
      .limit(input.limit)
    return { items: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) }
  },
})
