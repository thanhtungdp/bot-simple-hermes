import { sql } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { at, createdAt, id } from './columns'
import { dataTables } from './tables'
import { users } from './users'

/** Khi một dòng đổi hoặc tới ngày thì nhắn tin, giao việc cho bot hoặc gọi webhook. */
export const dataAutomations = pgTable(
  'data_automations',
  {
    id: id(),
    tableId: uuid('table_id')
      .notNull()
      .references(() => dataTables.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    trigger: jsonb('trigger').notNull(),
    filter: jsonb('filter').notNull(),
    /** Việc gọi webhook chỉ giữ mã webhook, địa chỉ và khóa ký nằm ở bảng `webhooks`. */
    actions: jsonb('actions').notNull(),
    /** Chạy bằng quyền của người này. */
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    /** Lần chạy theo ngày kế tiếp. Trống với loại chạy theo thay đổi. */
    nextAt: at('next_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('data_automations_table_idx').on(t.tableId),
    index('data_automations_due_idx').on(t.nextAt).where(sql`${t.enabled}`),
  ],
)

export const dataAutomationRuns = pgTable(
  'data_automation_runs',
  {
    id: id(),
    automationId: uuid('automation_id')
      .notNull()
      .references(() => dataAutomations.id, { onDelete: 'cascade' }),
    /** Sự kiện hoặc ngày đã gây ra lượt này, để không bao giờ chạy hai lần. */
    cause: text('cause').notNull(),
    test: boolean('test').notNull().default(false),
    /** Các dòng cần xét. Trống với loại chạy theo ngày, khi đó tìm theo ngày. */
    recordIds: jsonb('record_ids').$type<string[]>(),
    status: text('status', { enum: ['pending', 'done', 'skipped', 'failed'] })
      .notNull()
      .default('pending'),
    count: integer('count').notNull().default(0),
    error: text('error'),
    attempts: integer('attempts').notNull().default(0),
    /** Với lượt đang chạy, đây là hạn khóa: Worker chết giữa chừng thì lượt tự quay lại. */
    nextAttemptAt: at('next_attempt_at').notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('data_automation_runs_cause_key').on(t.automationId, t.cause),
    index('data_automation_runs_time_idx').on(t.automationId, t.createdAt),
    index('data_automation_runs_due_idx').on(t.nextAttemptAt).where(sql`${t.status} = 'pending'`),
  ],
)
