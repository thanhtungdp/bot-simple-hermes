import { bigint, index, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { createdAt, id } from './columns'
import { users } from './users'

export const conversations = pgTable('conversations', {
  id: id(),
  kind: text('kind', { enum: ['direct', 'channel'] }).notNull(),
  title: text('title').notNull(),
  lastSeq: bigint('last_seq', { mode: 'number' }).notNull().default(0),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: createdAt(),
})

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
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('messages_seq_key').on(t.conversationId, t.seq),
    uniqueIndex('messages_client_key').on(t.conversationId, t.senderId, t.clientId),
  ],
)
