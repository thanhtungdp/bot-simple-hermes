import { z } from 'zod'
import { Id, Timestamp } from './common'
import { Permission, Role } from './permissions'

export const ThemeId = z.string().regex(/^[a-z0-9-]{1,40}$/)

export const TEXT_SIZES = [15, 17, 20, 24] as const
export const TEXT_FONTS = ['be', 'lexend', 'roboto', 'serif'] as const

/** Cách hiện chữ trong khung chat. */
export const Reading = z.object({
  size: z.literal(TEXT_SIZES),
  font: z.enum(TEXT_FONTS),
  bold: z.boolean(),
  /** Nền sáng, chữ đậm màu, tin có viền: dễ đọc khi mắt kém hoặc ngoài nắng. */
  clear: z.boolean(),
})
export type Reading = z.infer<typeof Reading>

export const Me = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  role: Role,
  locale: z.enum(['vi', 'en']),
  theme: ThemeId,
  reading: Reading,
  permissions: z.array(Permission),
})
export type Me = z.infer<typeof Me>

/** Phần mà mọi người trong công ty thấy được về nhau. */
export const Person = z.object({ id: Id, name: z.string() })
export type Person = z.infer<typeof Person>

/** Tài khoản nhìn từ phía người quản lý. */
export const Account = Person.extend({
  email: z.string(),
  role: Role,
  disabledAt: Timestamp.nullable(),
  createdAt: Timestamp,
})
export type Account = z.infer<typeof Account>

/** Vai trò cấp được cho người khác. Mỗi bản cài chỉ có một chủ sở hữu. */
export const GrantableRole = z.enum(['admin', 'member'])
export type GrantableRole = z.infer<typeof GrantableRole>

export const Invite = z.object({
  id: Id,
  /** Ghi chú mời ai, để nhận ra lời mời trong danh sách. */
  label: z.string(),
  role: GrantableRole,
  invitedBy: z.string(),
  expiresAt: Timestamp,
  createdAt: Timestamp,
})
export type Invite = z.infer<typeof Invite>
