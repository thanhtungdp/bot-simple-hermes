import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { agents } from './agents'
import { at, createdAt, id } from './columns'
import { users } from './users'

export const conversations = pgTable(
  'conversations',
  {
    id: id(),
    kind: text('kind', { enum: ['direct', 'channel'] }).notNull(),
    title: text('title').notNull(),
    /** Có giá trị khi đây là cuộc nhắn riêng giữa `createdBy` và một bot. */
    agentId: uuid('agent_id').references((): AnyPgColumn => agents.id),
    lastSeq: bigint('last_seq', { mode: 'number' }).notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('conversations_agent_key')
      .on(t.createdBy, t.agentId)
      .where(sql`${t.kind} = 'direct'`),
  ],
)

export const members = pgTable(
  'members',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastReadSeq: bigint('last_read_seq', { mode: 'number' }).notNull().default(0),
    joinedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('members_user_idx').on(t.userId),
  ],
)

export const messages = pgTable(
  'messages',
  {
    id: id(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    seq: bigint('seq', { mode: 'number' }).notNull(),
    senderKind: text('sender_kind', { enum: ['user', 'agent', 'webhook', 'system'] }).notNull(),
    senderId: uuid('sender_id'),
    senderName: text('sender_name').notNull(),
    text: text('text').notNull(),
    clientId: text('client_id'),
    /** Lượt chạy đã tạo ra tin này, dùng để xem lại các bước bot đã làm. */
    runId: uuid('run_id'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('messages_seq_key').on(t.conversationId, t.seq),
    uniqueIndex('messages_client_key').on(t.conversationId, t.senderId, t.clientId),
  ],
)

/** Nội dung nằm ở kho file. Bảng này giữ thông tin và quyết định ai được xem. */
export const files = pgTable(
  'files',
  {
    id: id(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    /** Trống khi đã tải lên mà chưa gửi. Quá một ngày thì bị dọn. */
    messageId: uuid('message_id').references(() => messages.id, { onDelete: 'cascade' }),
    uploadedBy: uuid('uploaded_by').references(() => users.id),
    name: text('name').notNull(),
    mime: text('mime').notNull(),
    size: bigint('size', { mode: 'number' }).notNull(),
    width: integer('width'),
    height: integer('height'),
    hasPreview: boolean('has_preview').notNull().default(false),
    /** Trống khi chưa nhận đủ nội dung. */
    readyAt: at('ready_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('files_message_idx').on(t.messageId),
    index('files_unsent_idx').on(t.createdAt).where(sql`${t.messageId} is null`),
  ],
)
