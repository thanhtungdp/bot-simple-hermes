import type { AnyOperation } from '../kernel/operation'
import { agentOperations } from './agents'
import { apiKeyOperations } from './api-keys'
import { auditOperations } from './audit'
import { authOperations } from './auth'
import { chatOperations } from './chat'
import { inboundHookOperations } from './inbound-hooks'
import { userOperations } from './users'
import { webhookOperations } from './webhooks'

export const operations: readonly AnyOperation[] = [
  ...authOperations,
  ...userOperations,
  ...chatOperations,
  ...agentOperations,
  ...apiKeyOperations,
  ...webhookOperations,
  ...inboundHookOperations,
  ...auditOperations,
]
