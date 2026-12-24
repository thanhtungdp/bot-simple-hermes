import { createWebhook } from './operations/create-webhook'
import { deleteWebhook } from './operations/delete-webhook'
import { listDeliveries } from './operations/list-deliveries'
import { listWebhooks } from './operations/list-webhooks'
import { resendDelivery } from './operations/resend-delivery'
import { rotateSecret } from './operations/rotate-secret'
import { testWebhook } from './operations/test-webhook'
import { updateWebhook } from './operations/update-webhook'

export { queueWebhooks } from './delivery/queue'
export { createWebhookSender } from './delivery/worker'
export const webhookOperations = [
  createWebhook,
  listWebhooks,
  updateWebhook,
  deleteWebhook,
  rotateSecret,
  testWebhook,
  listDeliveries,
  resendDelivery,
]
