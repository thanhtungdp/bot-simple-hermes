import { sql } from 'drizzle-orm'
import { boolean, index, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { at, createdAt, id } from './columns'

export const users = pgTable(
  'users',
  {
    id: id(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    /**
     * Luôn đúng: tài khoản chỉ có được qua link quản trị gửi. Để `false` thì Better Auth xóa mật khẩu
     * và mọi phiên của người đó ở lần đầu họ vào bằng mã, và không cho nối Google hay Microsoft.
     */
    emailVerified: boolean('email_verified').notNull().default(true),
    /** Mã ảnh đại diện trong kho file. */
    image: text('image'),
    title: text('title').notNull().default(''),
    phone: text('phone').notNull().default(''),
    role: text('role', { enum: ['owner', 'admin', 'member'] }).notNull(),
    locale: text('locale', { enum: ['vi', 'en'] })
      .notNull()
      .default('vi'),
    /** Máy chủ không kiểm tra tên theme, app tự dùng mặc định khi gặp tên lạ. */
    theme: text('theme').notNull().default('whatsapp-flat'),
    /** Hình nền khung chat, `auto` là theo theme. Tên lạ thì app cũng tự dùng mặc định. */
    wallpaper: text('wallpaper').notNull().default('auto'),
    reading: jsonb('reading')
      .$type<{
        size: 15 | 17 | 20 | 24
        font: 'system' | 'be' | 'lexend' | 'roboto' | 'serif'
        bold: boolean
        clear: boolean
      }>()
      .notNull()
      .default({ size: 17, font: 'system', bold: false, clear: false }),
    disabledAt: at('disabled_at'),
    /** Lần gần nhất dùng app, ghi cách nhau vài phút. */
    lastSeenAt: at('last_seen_at'),
    createdAt: createdAt(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('users_email_key').on(sql`lower(${t.email})`)],
)

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' })

/** Lịch sử đăng nhập. Email không có tài khoản thì không ghi, vì có thể là mật khẩu gõ nhầm ô. */
export const signIns = pgTable(
  'sign_ins',
  {
    id: id(),
    userId: userId(),
    outcome: text('outcome', { enum: ['ok', 'wrongPassword', 'wrongCode', 'disabled'] }).notNull(),
    method: text('method', { enum: ['password', 'code', 'google', 'microsoft'] }),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
  },
  (t) => [
    index('sign_ins_user_idx').on(t.userId, t.id),
    index('sign_ins_created_idx').on(t.createdAt),
  ],
)

/** Ba bảng dưới do Better Auth quản lý. */
export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    userId: userId(),
    token: text('token').notNull().unique(),
    expiresAt: at('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
)

export const accounts = pgTable(
  'accounts',
  {
    id: id(),
    userId: userId(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    password: text('password'),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: at('access_token_expires_at'),
    refreshTokenExpiresAt: at('refresh_token_expires_at'),
    scope: text('scope'),
    createdAt: createdAt(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
)

export const verifications = pgTable('verifications', {
  id: id(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: at('expires_at').notNull(),
  createdAt: createdAt(),
  updatedAt: at('updated_at').notNull().defaultNow(),
})

/** Link dùng một lần: tạo chủ sở hữu sau khi cài, hoặc đặt lại mật khẩu cho một người. */
export const oneTimeTokens = pgTable('one_time_tokens', {
  tokenHash: text('token_hash').primaryKey(),
  purpose: text('purpose', { enum: ['setup', 'reset'] }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: at('expires_at').notNull(),
  createdAt: createdAt(),
})

/** Lời mời vào công ty. Dùng xong hoặc thu hồi thì xóa, nhật ký vẫn còn dấu vết. */
export const invites = pgTable('invites', {
  id: id(),
  tokenHash: text('token_hash').notNull().unique(),
  label: text('label').notNull().default(''),
  /** Có khi lời mời được gửi qua email. */
  email: text('email'),
  role: text('role', { enum: ['admin', 'member'] }).notNull(),
  invitedBy: uuid('invited_by')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: at('expires_at').notNull(),
  createdAt: createdAt(),
})
