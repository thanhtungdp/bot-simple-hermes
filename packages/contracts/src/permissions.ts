import { z } from 'zod'

export const PERMISSIONS = [
  'chat.read',
  'chat.write',
  'apiKeys.manage',
  'webhooks.manage',
  'audit.read',
  'users.manage',
  'agents.manage',
  'approvals.decide',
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
])

export const Role = z.enum(['owner', 'admin', 'member'])
export type Role = z.infer<typeof Role>

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  /** Đủ quyền quản trị, nhưng không đụng được tới người ngang cấp hoặc cao hơn. */
  admin: PERMISSIONS,
  member: ['chat.read', 'chat.write'],
}
