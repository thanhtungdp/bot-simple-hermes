import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  doublePrecision,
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
import { machines } from './machines'
import { users } from './users'

const REACTIONS = ['👍', '❤️', '😂', '😮', '🎉', '👀'] as const

export const agentServers = pgTable('agent_servers', {
  id: id(),
  kind: text('kind', { enum: ['hermes', 'hermes-api'] }).notNull(),
  name: text('name').notNull(),
  /** Trống khi máy tự gọi ra, vì lúc đó đi theo đường dây của `machineId`. */
  baseUrl: text('base_url').notNull(),
  machineId: uuid('machine_id').references(() => machines.id),
  /** Phiên đăng nhập hoặc khóa, đã mã hóa. Không bao giờ là mật khẩu. */
  credential: text('credential').notNull(),
  maxConcurrentRuns: integer('max_concurrent_runs').notNull().default(10),
  createdAt: createdAt(),
})

/** Nhân sự số. Tách khỏi máy chủ và profile nên đổi profile không mất lịch sử. */
export const agents = pgTable('agents', {
  id: id(),
  serverId: uuid('server_id')
    .notNull()
    .references(() => agentServers.id),
  profile: text('profile'),
  name: text('name').notNull(),
  role: text('role').notNull().default(''),
  color: text('color').notNull(),
  shape: text('shape', { enum: ['round', 'square', 'hex'] }).notNull(),
  /** Mã ảnh đại diện trong kho file. Trống là dùng hình khối. */
  avatar: uuid('avatar'),
  enabled: boolean('enabled').notNull().default(true),
  access: text('access', { enum: ['everyone', 'restricted'] })
    .notNull()
    .default('everyone'),
  approver: text('approver', { enum: ['requester', 'managers'] })
    .notNull()
    .default('managers'),
  /** File bot làm ra phải được duyệt, theo đúng người duyệt ở `approver`. */
  reviewFiles: boolean('review_files').notNull().default(false),
  busyMode: text('busy_mode', { enum: ['queue', 'steer', 'interrupt'] })
    .notNull()
    .default('queue'),
  memory: text('memory', { enum: ['thread', 'channel'] })
    .notNull()
    .default('thread'),
  /** Cảm xúc bot thả vào tin giao việc khi nhận việc và khi trả lời xong. Trống là không thả. */
  startReaction: text('start_reaction', { enum: REACTIONS }).default('❤️'),
  doneReaction: text('done_reaction', { enum: REACTIONS }).default('👍'),
  createdAt: createdAt(),
})

/** Những người được dùng một bot có `access` là `restricted`. */
export const agentUsers = pgTable(
  'agent_users',
  {
    agentId: uuid('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.agentId, t.userId] })],
)

export const agentRuns = pgTable(
  'agent_runs',
  {
    id: id(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => agents.id),
    triggerMessageId: uuid('trigger_message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    /** Mỗi chủ đề trong kênh là một mạch riêng của bot. Cuộc nhắn riêng thì để trống. */
    threadId: uuid('thread_id').references(() => messages.id, { onDelete: 'cascade' }),
    /** Các lượt cùng mạch thì chạy lần lượt và nối tiếp trí nhớ của nhau. */
    lane: uuid('lane').notNull(),
    /** Đã chen vào một lượt đang chạy thay vì chạy riêng. */
    mergedInto: uuid('merged_into'),
    requestedBy: uuid('requested_by').references(() => users.id),
    status: text('status', {
      enum: ['queued', 'running', 'waiting', 'completed', 'failed', 'stopped'],
    })
      .notNull()
      .default('queued'),
    externalId: text('external_id'),
    attempt: integer('attempt').notNull().default(1),
    stopRequestedAt: at('stop_requested_at'),
    error: text('error'),
    /**
     * Đang chạy: hạn giữ của Worker, hết hạn thì Worker khác nhận lại.
     * Đang chờ: chưa chạy trước thời điểm này, dùng khi máy chủ bot báo bận.
     */
    leaseUntil: at('lease_until'),
    startedAt: at('started_at'),
    finishedAt: at('finished_at'),
    /** Máy chủ bot đếm giúp. Trống khi lượt chạy từ bản cũ hoặc không đọc được số đếm. */
    model: text('model'),
    inputTokens: bigint('input_tokens', { mode: 'number' }),
    cachedTokens: bigint('cached_tokens', { mode: 'number' }),
    outputTokens: bigint('output_tokens', { mode: 'number' }),
    costUsd: doublePrecision('cost_usd'),
    /** Số dòng dữ liệu bot đã đọc cho lượt này. */
    rowsRead: integer('rows_read').notNull().default(0),
    /** Đã có người duyệt cho đọc quá mức. */
    readsAll: boolean('reads_all').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index('agent_runs_usage_idx').on(t.agentId, t.createdAt),
    uniqueIndex('agent_runs_trigger_key').on(t.triggerMessageId, t.agentId),
    index('agent_runs_active_idx')
      .on(t.conversationId)
      .where(sql`${t.status} in ('queued', 'running', 'waiting')`),
  ],
)

export const runSteps = pgTable(
  'run_steps',
  {
    id: id(),
    runId: uuid('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    label: text('label').notNull(),
    detail: text('detail'),
    status: text('status', { enum: ['running', 'done', 'failed'] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('run_steps_external_key').on(t.runId, t.externalId)],
)

export const approvals = pgTable(
  'approvals',
  {
    id: id(),
    runId: uuid('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['approval', 'question', 'rows'] }).notNull(),
    externalId: text('external_id').notNull(),
    /** Dữ liệu riêng của máy chủ bot, gửi trả nguyên vẹn khi trả lời. */
    context: jsonb('context').notNull(),
    title: text('title').notNull(),
    detail: text('detail'),
    choices: jsonb('choices').$type<string[]>().notNull(),
    decision: text('decision'),
    decidedBy: uuid('decided_by').references(() => users.id),
    decidedAt: at('decided_at'),
    /** Đã chuyển câu trả lời tới máy chủ bot. */
    deliveredAt: at('delivered_at'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('approvals_external_key').on(t.runId, t.externalId)],
)
