import { pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { agents } from './agents'
import { at, createdAt } from './columns'
import { users } from './users'

/** Mỗi bot có nhiều nhất một mã. Đổi mã thì mã cũ hết tác dụng ngay. */
export const botTokens = pgTable('bot_tokens', {
  agentId: uuid('agent_id')
    .primaryKey()
    .references(() => agents.id, { onDelete: 'cascade' }),
  /** Phần số đứng trước dấu hai chấm, dùng để tìm bot. */
  number: text('number').notNull().unique(),
  secretHash: text('secret_hash').notNull(),
  /** Bản mã hóa của cả mã, để người quản lý chép lại được. */
  sealed: text('sealed').notNull(),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  lastUsedAt: at('last_used_at'),
})
