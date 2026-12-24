import type { AnyOperation } from '../kernel/operation'
import { apiKeyOperations } from './api-keys'
import { auditOperations } from './audit'
import { chatOperations } from './chat'
import { inboundHookOperations } from './inbound-hooks'
import { userOperations } from './users'
import { webhookOperations } from './webhooks'

export const operations: readonly AnyOperation[] = [
  ...userOperations,
  ...chatOperations,
  ...apiKeyOperations,
  ...webhookOperations,
  ...inboundHookOperations,
  ...auditOperations,
]
