import { jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { at, createdAt, id } from './columns'
import { users } from './users'

/** Agent tìm thấy trên một máy, đúng như máy đó báo về. */
export interface MachineAgent {
  kind: string
  version: string | null
  problem: 'outdated' | 'broken' | null
}

/** Máy tự gọi ra và giữ đường dây tới Simple, nên không cần địa chỉ hay mở cổng. */
export const machines = pgTable('machines', {
  id: id(),
  name: text('name').notNull(),
  /** Mã dùng một lần trong lệnh cài. Xóa ngay khi máy đã đổi mã lấy khóa. */
  codeHash: text('code_hash').unique(),
  codeExpiresAt: at('code_expires_at'),
  /** Khóa riêng của máy. Trống là chưa nối hoặc đã bị ngắt. */
  tokenHash: text('token_hash').unique(),
  hostname: text('hostname'),
  platform: text('platform'),
  version: text('version'),
  agents: jsonb('agents').$type<MachineAgent[]>().notNull().default([]),
  /** Lần cuối đường dây còn sống. Trống là đang tắt. */
  seenAt: at('seen_at'),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: createdAt(),
})
