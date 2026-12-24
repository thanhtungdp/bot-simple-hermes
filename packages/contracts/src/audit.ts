import { z } from 'zod'
import { Id, Timestamp } from './common'

export const AuditSource = z.enum(['app', 'api', 'mcp', 'hook', 'system'])
export type AuditSource = z.infer<typeof AuditSource>

export const AuditEntry = z.object({
  id: Id,
  operation: z.string(),
  source: AuditSource,
  actorKind: z.string(),
  actorId: Id.nullable(),
  userId: Id.nullable(),
  userName: z.string().nullable(),
  /** Tên người, bot hoặc nhóm quyền bị tác động. */
  targetName: z.string().nullable(),
  outcome: z.enum(['ok', 'denied']),
  traceId: z.string(),
  createdAt: Timestamp,
})
export type AuditEntry = z.infer<typeof AuditEntry>

export const SignIn = z.object({
  id: Id,
  userId: Id,
  userName: z.string(),
  outcome: z.enum(['ok', 'wrongPassword', 'wrongCode', 'disabled']),
  method: z
    .enum(['password', 'code', 'google', 'microsoft'])
    .nullable()
    .describe('Rỗng với các lần trước khi có nhiều cách đăng nhập.'),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: Timestamp,
})
export type SignIn = z.infer<typeof SignIn>
