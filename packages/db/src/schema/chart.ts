import { integer, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { at } from './columns'
import { users } from './users'

/**
 * Sơ đồ tổ chức, chỉ có một dòng. Bản nháp được lưu và công bố nguyên bản một lần, nên cả sơ đồ nằm
 * trong một ô thay vì chia thành nhiều bảng. Nội dung theo `Chart` trong `@simple/contracts`.
 */
export const orgChart = pgTable('org_chart', {
  id: text('id').primaryKey(),
  live: jsonb('live').notNull(),
  draft: jsonb('draft').notNull(),
  version: integer('version').notNull().default(0),
  publishedAt: at('published_at'),
  publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: at('updated_at').notNull().defaultNow(),
})
