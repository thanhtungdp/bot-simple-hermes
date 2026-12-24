import { z } from 'zod'
import { Id, Timestamp } from './common'
import { Permission } from './permissions'

export const ApiKey = z.object({
  id: Id,
  name: z.string(),
  prefix: z.string(),
  permissions: z.array(Permission),
  expiresAt: Timestamp.nullable(),
  lastUsedAt: Timestamp.nullable(),
  revokedAt: Timestamp.nullable(),
  createdAt: Timestamp,
})
export type ApiKey = z.infer<typeof ApiKey>
