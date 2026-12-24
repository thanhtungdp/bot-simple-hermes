import type { AnyOperation } from '../kernel/operation'
import { agentOperations } from './agents'
import { apiKeyOperations } from './api-keys'
import { auditOperations } from './audit'
import { authOperations } from './auth'
import { chatOperations } from './chat'
import { fileOperations } from './files'
import { inboundHookOperations } from './inbound-hooks'
import { notificationOperations } from './notifications'
import { userOperations } from './users'
import { webhookOperations } from './webhooks'

export const operations: readonly AnyOperation[] = [
  ...authOperations,
  ...userOperations,
  ...chatOperations,
  ...fileOperations,
  ...agentOperations,
  ...apiKeyOperations,
  ...webhookOperations,
  ...inboundHookOperations,
  ...notificationOperations,
  ...auditOperations,
]
