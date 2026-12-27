import { sql } from 'drizzle-orm'
import { boolean, index, jsonb, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core'
import { at, createdAt, id } from './columns'

/** Cài đặt chung của cả bản cài, mỗi mục một dòng. */
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
})

/**
 * Đúng một dòng. Trigger đổi mã này mỗi khi cấu trúc bảng, quyền hay danh sách người thay đổi, nên máy
 * chủ được nhớ các phần đó trong bộ nhớ mà vẫn biết ngay lúc chúng cũ. Xem `platform/structure.ts`.
 */
export const structureVersion = pgTable('structure_version', {
  id: boolean('id').primaryKey().default(true),
  version: uuid('version').notNull().defaultRandom(),
})

/** Sự kiện được ghi cùng giao dịch với dữ liệu, Worker đọc ra để gửi webhook. */
export const outbox = pgTable(
  'outbox',
  {
    id: id(),
    type: text('type').notNull(),
    payload: jsonb('payload').notNull(),
    traceId: text('trace_id').notNull(),
    dispatchedAt: at('dispatched_at'),
    createdAt: createdAt(),
  },
  (t) => [index('outbox_pending_idx').on(t.id).where(sql`${t.dispatchedAt} is null`)],
)

export const auditLog = pgTable(
  'audit_log',
  {
    id: id(),
    operation: text('operation').notNull(),
    source: text('source', { enum: ['app', 'api', 'mcp', 'hook', 'system'] }).notNull(),
    actorKind: text('actor_kind').notNull(),
    actorId: uuid('actor_id'),
    userId: uuid('user_id'),
    /** Người, bot hoặc nhóm quyền bị tác động, khi thao tác có nói rõ. */
    targetId: uuid('target_id'),
    outcome: text('outcome', { enum: ['ok', 'denied'] }).notNull(),
    traceId: text('trace_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_log_operation_idx').on(t.operation, t.id),
    index('audit_log_user_idx').on(t.userId, t.id),
  ],
)

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    actorId: uuid('actor_id').notNull(),
    key: text('key').notNull(),
    requestHash: text('request_hash').notNull(),
    response: jsonb('response'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.actorId, t.key] }),
    index('idempotency_created_idx').on(t.createdAt),
  ],
)
