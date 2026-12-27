import { z } from 'zod'
import { Id } from './common'

export const PERMISSIONS = [
  'chat.read',
  'chat.write',
  'channels.create',
  'agents.use',
  'apiKeys.manage',
  'webhooks.manage',
  'audit.read',
  'users.manage',
  'agents.manage',
  'approvals.decide',
  'system.manage',
  /** Đọc và ghi dòng. Từng bộ dữ liệu còn có danh sách riêng ai được dùng. */
  'data.read',
  'data.write',
  /** Tạo bộ dữ liệu, bảng, cột và cách xem. */
  'data.build',
  /** Tải cả bảng về máy, và để bot đọc nhiều dòng thay mình. */
  'data.export',
  /** Sửa bản nháp và công bố sơ đồ tổ chức. Ai cũng xem được bản đã công bố. */
  'chart.edit',
] as const

export const Permission = z.enum(PERMISSIONS)
export type Permission = z.infer<typeof Permission>

/**
 * Quyền quản trị và quyền duyệt không bao giờ được mở qua MCP,
 * để bot không tự cấp quyền hoặc tự duyệt việc của nó.
 */
export const MCP_FORBIDDEN_PERMISSIONS: ReadonlySet<Permission> = new Set([
  'apiKeys.manage',
  'webhooks.manage',
  'users.manage',
  'agents.manage',
  'approvals.decide',
  'system.manage',
])

export const Role = z.enum(['owner', 'admin', 'member'])
export type Role = z.infer<typeof Role>

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  /**
   * Đủ quyền quản trị, trừ phần máy chủ như sao lưu và cập nhật. Không đụng được tới người ngang
   * cấp hoặc cao hơn.
   */
  admin: PERMISSIONS.filter((permission) => permission !== 'system.manage'),
  /** Phần tối thiểu. Các nhóm quyền cộng thêm vào đây. */
  member: ['chat.read', 'chat.write', 'data.read', 'data.write'],
}

/** Những quyền bật tắt được trong một nhóm quyền. Phần máy chủ chỉ dành cho chủ sở hữu. */
export const GROUP_PERMISSIONS = [
  'channels.create',
  'agents.use',
  'approvals.decide',
  'agents.manage',
  'users.manage',
  'data.build',
  'data.export',
  'chart.edit',
] as const satisfies readonly Permission[]

/**
 * Một người ở được nhiều nhóm và được cộng quyền của các nhóm đó. Nhóm mặc định áp dụng cho tất cả
 * mọi người. Chủ sở hữu và quản trị luôn đủ quyền nên không cần nhóm.
 */
export const PermissionGroup = z.object({
  id: Id,
  name: z.string(),
  isDefault: z.boolean(),
  permissions: z.array(z.enum(GROUP_PERMISSIONS)),
  agentIds: z.array(Id).describe('Các bot giới hạn mà nhóm này được dùng thêm.'),
  memberIds: z.array(Id),
})
export type PermissionGroup = z.infer<typeof PermissionGroup>

/** Những gì một người, hoặc một nhóm, thật sự làm được. */
export const Access = z.object({ permissions: z.array(Permission), agentIds: z.array(Id) })
export type Access = z.infer<typeof Access>
