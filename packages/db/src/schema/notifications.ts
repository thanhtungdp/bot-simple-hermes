import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { at, createdAt, id } from './columns'
import { sessions, users } from './users'

/**
 * Nơi nhận thông báo của một trình duyệt. Gắn với phiên đăng nhập, nên đăng xuất, khóa tài khoản
 * hay đặt lại mật khẩu là máy đó ngừng nhận ngay.
 */
export const pushSubscriptions = pgTable('push_subscriptions', {
  sessionId: uuid('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  createdAt: createdAt(),
})

/** Thông báo đang chờ gửi. Chỉ giữ mã tham chiếu, nội dung đọc lại lúc gửi. */
export const pushQueue = pgTable(
  'push_queue',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['message', 'failed', 'approval', 'review', 'test'] }).notNull(),
    /** Mã của tin nhắn, lượt chạy hoặc yêu cầu duyệt, tùy theo `kind`. */
    refId: uuid('ref_id').notNull(),
    sendAfter: at('send_after').notNull(),
  },
  (t) => [index('push_queue_due_idx').on(t.sendAfter)],
)
