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
  outcome: z.enum(['ok', 'denied']),
  traceId: z.string(),
  createdAt: Timestamp,
})
export type AuditEntry = z.infer<typeof AuditEntry>
