import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { agents } from './agents'
import { at, createdAt, id } from './columns'
import { dataTables } from './tables'
import { topics } from './topics'
import { users } from './users'

export const conversations = pgTable(
  'conversations',
  {
    id: id(),
    kind: text('kind', { enum: ['direct', 'channel'] }).notNull(),
    title: text('title').notNull(),
    /** Icon và màu của kênh. Trống là hình nhiều người mặc định. */
    look: jsonb('look').$type<{ icon: string; color: string }>(),
    /** Mã ảnh đại diện trong kho file. Trống là dùng icon. */
    avatar: uuid('avatar'),
    /** Có giá trị khi đây là cuộc nhắn riêng giữa `createdBy` và một bot. */
    agentId: uuid('agent_id').references((): AnyPgColumn => agents.id),
    /** Hai mã người xếp theo thứ tự, để hai người chỉ có một cuộc nhắn riêng. */
    pairKey: text('pair_key'),
    lastSeq: bigint('last_seq', { mode: 'number' }).notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id),
    /** Tin mới tự xóa sau số giờ này. Trống là giữ mãi. */
    ttlHours: integer('ttl_hours'),
    /** Kênh chia thành nhiều topic. */
    topicsEnabled: boolean('topics_enabled').notNull().default(false),
    /**
     * Có giá trị khi đây là phần bình luận của một dòng trong mục Dữ liệu. Bảng hoặc dòng bị xóa hẳn
     * thì `tableId` trống, Worker sẽ dọn nốt.
     */
    tableId: uuid('table_id').references((): AnyPgColumn => dataTables.id, {
      onDelete: 'set null',
    }),
    recordId: uuid('record_id'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('conversations_record_key')
      .on(t.recordId, t.tableId)
      .where(sql`${t.recordId} is not null`),
    index('conversations_table_idx').on(t.tableId).where(sql`${t.recordId} is not null`),
    uniqueIndex('conversations_agent_key')
      .on(t.createdBy, t.agentId)
      .where(sql`${t.kind} = 'direct'`),
    uniqueIndex('conversations_pair_key').on(t.pairKey),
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
    muted: boolean('muted').notNull().default(false),
    pinned: boolean('pinned').notNull().default(false),
    /** Hình nền riêng của người này cho cuộc trò chuyện. Trống là theo lựa chọn chung. */
    wallpaper: text('wallpaper'),
    /** Bình luận của một dòng: không hiện trong danh sách chat, tìm kiếm và kho file. */
    hidden: boolean('hidden').notNull().default(false),
    joinedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('members_user_idx').on(t.userId),
  ],
)

/** Bot có mặt trong kênh nhóm. Cuộc nhắn riêng dùng `conversations.agentId`. */
export const conversationAgents = pgTable(
  'conversation_agents',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id')
      .notNull()
      .references((): AnyPgColumn => agents.id, { onDelete: 'cascade' }),
    addedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.conversationId, t.agentId] })],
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
    /** Tin mở đầu luồng trả lời. Tin trả lời vẫn chung dãy số thứ tự với cả cuộc trò chuyện. */
    threadId: uuid('thread_id').references((): AnyPgColumn => messages.id, { onDelete: 'cascade' }),
    /** Trống là topic chung, hoặc kênh không chia topic. */
    topicId: uuid('topic_id').references((): AnyPgColumn => topics.id),
    /** Tin được trích dẫn. */
    replyToId: uuid('reply_to_id').references((): AnyPgColumn => messages.id, {
      onDelete: 'set null',
    }),
    mentions: jsonb('mentions')
      .$type<{ kind: 'user' | 'agent'; id: string; name: string }[]>()
      .notNull()
      .default([]),
    clientId: text('client_id'),
    /** Nói trong cuộc gọi thoại, không phải gõ. */
    spoken: boolean('spoken').notNull().default(false),
    /** Người viết ra tin gốc, khi tin này được chuyển tiếp từ nơi khác. */
    forwardedFrom: jsonb('forwarded_from').$type<{
      kind: 'user' | 'agent' | 'webhook' | 'system'
      id: string | null
      name: string
    }>(),
    /** Lượt chạy đã tạo ra tin này, dùng để xem lại các bước bot đã làm. */
    runId: uuid('run_id'),
    /** Có giá trị khi tin kèm file do bot làm ra và bot đó phải chờ duyệt. */
    reviewStatus: text('review_status', { enum: ['waiting', 'approved', 'returned'] }),
    reviewedBy: text('reviewed_by'),
    reviewedAt: at('reviewed_at'),
    expiresAt: at('expires_at'),
    /** Đã xóa nội dung. Dòng này còn lại để số thứ tự không bị hở. */
    erasedAt: at('erased_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('messages_seq_key').on(t.conversationId, t.seq),
    index('messages_thread_idx').on(t.threadId, t.seq).where(sql`${t.threadId} is not null`),
    index('messages_topic_idx').on(t.topicId, t.seq).where(sql`${t.topicId} is not null`),
    index('messages_reply_idx').on(t.replyToId).where(sql`${t.replyToId} is not null`),
    uniqueIndex('messages_client_key').on(t.conversationId, t.senderId, t.clientId),
    index('messages_expiry_idx')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} is not null and ${t.erasedAt} is null`),
    index('messages_links_idx').on(t.conversationId, t.id).where(sql`${t.text} ~ 'https?://'`),
    index('messages_review_idx').on(t.id).where(sql`${t.reviewStatus} = 'waiting'`),
    // `search_key` là chữ đã bỏ dấu, PostgreSQL tự tính (bản nâng cấp 0016). Không khai báo thành cột
    // ở đây để các câu đọc tin không phải tải nó về.
    index('messages_search_idx').using('gin', sql`search_key gin_trgm_ops`),
  ],
)

export const messageReactions = pgTable(
  'message_reactions',
  {
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    /** Người hoặc bot đã thả, đúng một trong hai có giá trị. */
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id').references((): AnyPgColumn => agents.id, { onDelete: 'cascade' }),
    emoji: text('emoji').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique('message_reactions_key')
      .on(t.messageId, t.userId, t.agentId, t.emoji)
      .nullsNotDistinct(),
  ],
)

/** Nội dung nằm ở kho file. Bảng này giữ thông tin và quyết định ai được xem. */
export const files = pgTable(
  'files',
  {
    id: id(),
    /** File nằm trong một cuộc trò chuyện hoặc một bảng của mục Dữ liệu. */
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'cascade',
    }),
    /** Bảng mà file được tải lên. Ô nào đang giữ file thì ghi ở `data_links`. */
    tableId: uuid('table_id').references((): AnyPgColumn => dataTables.id, {
      onDelete: 'set null',
    }),
    /** Lần cuối bị bỏ khỏi một ô. Không ô nào giữ thì một ngày sau mới dọn, để còn hoàn tác. */
    releasedAt: at('released_at'),
    /** Trống khi đã tải lên mà chưa gửi. Quá một ngày thì bị dọn. */
    messageId: uuid('message_id').references(() => messages.id, { onDelete: 'cascade' }),
    uploadedBy: uuid('uploaded_by').references(() => users.id),
    name: text('name').notNull(),
    mime: text('mime').notNull(),
    size: bigint('size', { mode: 'number' }).notNull(),
    width: integer('width'),
    height: integer('height'),
    /** Số giây của tin thoại. */
    duration: integer('duration'),
    hasPreview: boolean('has_preview').notNull().default(false),
    /**
     * File chuyển tiếp dùng chung nội dung với file gốc: đây là mã mà nội dung được cất dưới tên đó.
     * Trống là nội dung nằm dưới mã của chính dòng này. Dòng cuối cùng bị xóa thì nội dung mới bị xóa.
     */
    contentId: uuid('content_id'),
    /** Trống khi chưa nhận đủ nội dung. */
    readyAt: at('ready_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('files_message_idx').on(t.messageId),
    index('files_content_idx').on(t.contentId).where(sql`${t.contentId} is not null`),
    index('files_sent_idx').on(t.conversationId, t.id).where(sql`${t.messageId} is not null`),
    // `search_key` là tên đã bỏ dấu, PostgreSQL tự tính (bản nâng cấp 0024), giống bảng tin.
    index('files_search_idx').using('gin', sql`search_key gin_trgm_ops`),
    index('files_unsent_idx').on(t.createdAt).where(sql`${t.messageId} is null`),
  ],
)
