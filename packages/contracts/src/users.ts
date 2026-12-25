import { z } from 'zod'
import { Id, Timestamp } from './common'
import { Permission, Role } from './permissions'

export const ThemeId = z.string().regex(/^[a-z0-9-]{1,40}$/)

/** Hình nền khung chat. `auto` là hình đi kèm theme. */
export const WallpaperId = ThemeId

export const TEXT_SIZES = [15, 17, 20, 24] as const
export const TEXT_FONTS = ['system', 'be', 'lexend', 'roboto', 'serif'] as const

/** Cách hiện chữ. Kiểu chữ áp dụng cho cả app, phần còn lại cho khung chat. */
export const Reading = z.object({
  size: z.literal(TEXT_SIZES),
  font: z.enum(TEXT_FONTS),
  bold: z.boolean(),
  /** Nền sáng, chữ đậm màu, tin có viền: dễ đọc khi mắt kém hoặc ngoài nắng. */
  clear: z.boolean(),
})
export type Reading = z.infer<typeof Reading>

/** Phần hồ sơ mỗi người tự điền. */
export const Profile = z.object({
  name: z.string().trim().min(1).max(80),
  title: z.string().trim().max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d .()-]{0,29}$/, 'Số điện thoại chỉ gồm chữ số')
    .or(z.literal('')),
})
export type Profile = z.infer<typeof Profile>

/** Mã ảnh đại diện, đổi ảnh là đổi mã. Trống thì hiện chữ cái đầu của tên. */
const AvatarId = Id.nullable()

export const Me = z.object({
  id: Id,
  name: z.string(),
  title: z.string(),
  phone: z.string(),
  avatar: AvatarId,
  email: z.string(),
  role: Role,
  locale: z.enum(['vi', 'en']),
  theme: ThemeId,
  wallpaper: WallpaperId.default('auto'),
  reading: Reading,
  permissions: z.array(Permission),
})
export type Me = z.infer<typeof Me>

/** Phần mà mọi người trong công ty thấy được về nhau. */
export const Person = z.object({ id: Id, name: z.string() })
export type Person = z.infer<typeof Person>

/** Một người trong danh bạ công ty. */
export const Colleague = Person.extend({ title: z.string(), avatar: AvatarId })
export type Colleague = z.infer<typeof Colleague>

/** Tài khoản nhìn từ phía người quản lý. */
export const Account = Colleague.extend({
  email: z.string(),
  phone: z.string(),
  role: Role,
  groupIds: z.array(Id),
  agentIds: z.array(Id).describe('Các bot giới hạn được cấp riêng cho người này.'),
  /** Bên đang xem có được quản lý người này không. */
  manageable: z.boolean(),
  disabledAt: Timestamp.nullable(),
  lastSeenAt: Timestamp.nullable().describe('Lần gần nhất dùng app, sai lệch vài phút.'),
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
  /** Có khi lời mời đã được gửi qua email. */
  email: z.string().nullable(),
  role: GrantableRole,
  invitedBy: z.string(),
  expiresAt: Timestamp,
  createdAt: Timestamp,
})
export type Invite = z.infer<typeof Invite>
