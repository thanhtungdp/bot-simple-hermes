import type { AnyOperation } from '../kernel/operation'
import { agentOperations } from './agents'
import { apiKeyOperations } from './api-keys'
import { auditOperations } from './audit'
import { authOperations } from './auth'
import { automationOperations } from './automations'
import { boardOperations } from './board'
import { botApiOperations } from './bot-api'
import { chartOperations } from './chart'
import { chatOperations } from './chat'
import { commentOperations } from './comments'
import { dashboardOperations } from './dashboards'
import { fileOperations } from './files'
import { formOperations } from './forms'
import { inboundHookOperations } from './inbound-hooks'
import { machineOperations } from './machines'
import { mailOperations } from './mail'
import { notificationOperations } from './notifications'
import { organizationOperations } from './organization'
import { permissionGroupOperations } from './permission-groups'
import { recordOperations } from './records'
import { screenOperations } from './screens'
import { systemOperations } from './system'
import { tableOperations } from './tables'
import { templateOperations } from './templates'
import { userOperations } from './users'
import { webhookOperations } from './webhooks'

export const operations: readonly AnyOperation[] = [
  ...authOperations,
  ...userOperations,
  ...permissionGroupOperations,
  ...chatOperations,
  ...boardOperations,
  ...fileOperations,
  ...tableOperations,
  ...recordOperations,
  ...commentOperations,
  ...automationOperations,
  ...dashboardOperations,
  ...formOperations,
  ...templateOperations,
  ...agentOperations,
  ...machineOperations,
  ...botApiOperations,
  ...apiKeyOperations,
  ...webhookOperations,
  ...inboundHookOperations,
  ...notificationOperations,
  ...organizationOperations,
  ...chartOperations,
  ...mailOperations,
  ...screenOperations,
  ...systemOperations,
  ...auditOperations,
]
