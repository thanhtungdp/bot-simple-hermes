import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  bigint,
  boolean,
  index,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { conversations } from './chat'
import { at, createdAt, id } from './columns'
import { users } from './users'

/** Kênh nhóm chia thành nhiều topic. Tin không thuộc topic nào nằm ở topic chung. */
export const topics = pgTable(
  'topics',
  {
    id: id(),
    /** Số để gọi topic bằng mã của bot. Bắt đầu rất cao nên không lẫn với số thứ tự của tin. */
    number: bigint('number', { mode: 'number' })
      .notNull()
      .generatedAlwaysAsIdentity({ startWith: 1_000_000_001 }),
    conversationId: uuid('conversation_id')
      .notNull()
      .references((): AnyPgColumn => conversations.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    icon: text('icon').notNull(),
    /** Topic chung của kênh, có sẵn khi bật topic và không xóa được. */
    general: boolean('general').notNull().default(false),
    /** Việc giao cho bot ở chế độ Làm việc, không hiện trong Nhắn tin. */
    task: boolean('task').notNull().default(false),
    pinned: boolean('pinned').notNull().default(false),
    closed: boolean('closed').notNull().default(false),
    lastSeq: bigint('last_seq', { mode: 'number' }).notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: createdAt(),
    /** Đã xóa. Dòng còn lại để tin tới trễ biết mình không còn chỗ. */
    deletedAt: at('deleted_at'),
  },
  (t) => [
    index('topics_conversation_idx').on(t.conversationId),
    uniqueIndex('topics_number_key').on(t.number),
    uniqueIndex('topics_general_key').on(t.conversationId).where(sql`${t.general}`),
  ],
)

/** Phần riêng của từng người với từng topic: đã đọc tới đâu, có tắt báo không. */
export const topicStates = pgTable(
  'topic_states',
  {
    topicId: uuid('topic_id')
      .notNull()
      .references(() => topics.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastReadSeq: bigint('last_read_seq', { mode: 'number' }).notNull().default(0),
    muted: boolean('muted').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.topicId, t.userId] })],
)
