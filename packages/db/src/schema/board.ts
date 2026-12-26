import { sql } from 'drizzle-orm'
import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { conversations, messages } from './chat'
import { at, createdAt, id } from './columns'
import { users } from './users'

export const boardItems = pgTable(
  'board_items',
  {
    id: id(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['pin', 'note', 'poll', 'reminder'] }).notNull(),
    text: text('text').notNull().default(''),
    messageId: uuid('message_id').references(() => messages.id, { onDelete: 'cascade' }),
    options: jsonb('options').$type<string[]>().notNull().default([]),
    dueAt: at('due_at'),
    remindedAt: at('reminded_at'),
    /** Chỗ của tin ghim sau khi có người sắp xếp. Tin mới ghim chưa có số nên nằm trên cùng. */
    position: integer('position'),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index('board_items_conversation_idx').on(t.conversationId, t.id),
    uniqueIndex('board_items_pin_key').on(t.messageId).where(sql`${t.kind} = 'pin'`),
    index('board_items_due_idx')
      .on(t.dueAt)
      .where(sql`${t.kind} = 'reminder' and ${t.remindedAt} is null`),
  ],
)

/** Mỗi người một phiếu trong mỗi bình chọn. */
export const boardVotes = pgTable(
  'board_votes',
  {
    itemId: uuid('item_id')
      .notNull()
      .references(() => boardItems.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    option: integer('option').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.userId] })],
)
