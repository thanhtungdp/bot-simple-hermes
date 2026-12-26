import { type Db, webhookDeliveries, webhooks } from '@simple/db'
import { eq } from 'drizzle-orm'
import type { Logger } from '../../../platform/logger'
import type { Services } from '../../../platform/services'
import { type ClaimedDelivery, RETRY_DELAYS_MS } from './queue'
import { sendWebhook } from './send'
import { signWebhook } from './signature'
import { withhold } from './withhold'

type Outcome = { ok: true; status: number } | { ok: false; status: number | null; error: string }

function activeSecrets({ webhook }: ClaimedDelivery, services: Services): string[] {
  const { secret, previousSecret, previousSecretExpiresAt } = webhook
  const overlapping =
    previousSecret && previousSecretExpiresAt && previousSecretExpiresAt > new Date()
  return [secret, ...(overlapping ? [previousSecret] : [])].map(services.secrets.open)
}

async function send(claimed: ClaimedDelivery, services: Services): Promise<Outcome> {
  const { event, webhook } = claimed
  const body = JSON.stringify({
    type: event.type,
    timestamp: event.createdAt.toISOString(),
    ...(await withhold(services.db, event)),
  })
  const timestamp = Math.floor(Date.now() / 1000)
  try {
    const status = await sendWebhook({
      url: webhook.url,
      body,
      allowInternal: services.config.WEBHOOK_ALLOW_INTERNAL,
      headers: {
        'content-type': 'application/json',
        'user-agent': 'Simple-Webhooks/1',
        'webhook-id': event.id,
        'webhook-timestamp': String(timestamp),
        'webhook-signature': signWebhook(
          activeSecrets(claimed, services),
          event.id,
          timestamp,
          body,
        ),
      },
    })
    if (status >= 200 && status < 300) return { ok: true, status }
    return { ok: false, status, error: `Bên nhận trả về mã ${status}` }
  } catch (error) {
    return { ok: false, status: null, error: (error as Error).message.slice(0, 500) }
  }
}

/** Lệch ngẫu nhiên tối đa 10% để nhiều lượt lỗi cùng lúc không dồn về một thời điểm. */
const withJitter = (ms: number) => ms * (1 + Math.random() * 0.1)

async function record(db: Db, { delivery, webhook }: ClaimedDelivery, outcome: Outcome) {
  const gone = !outcome.ok && outcome.status === 410
  const delay = gone ? undefined : RETRY_DELAYS_MS[delivery.attempts - 1]
  const willRetry = !outcome.ok && delay !== undefined
  const now = new Date()
  await db
    .update(webhookDeliveries)
    .set({
      status: outcome.ok ? 'delivered' : willRetry ? 'pending' : 'failed',
      lastStatusCode: outcome.status,
      lastError: outcome.ok ? null : outcome.error,
      deliveredAt: outcome.ok ? now : null,
      nextAttemptAt: willRetry ? new Date(now.getTime() + withJitter(delay)) : null,
    })
    .where(eq(webhookDeliveries.id, delivery.id))
  if (gone) {
    await db
      .update(webhooks)
      .set({ enabled: false, disabledReason: 'Bên nhận báo địa chỉ không còn dùng (410)' })
      .where(eq(webhooks.id, webhook.id))
  }
}

export async function attemptDelivery(claimed: ClaimedDelivery, services: Services, log: Logger) {
  const { delivery, event, webhook } = claimed
  if (!webhook.enabled && event.type !== 'webhook.test') {
    await services.db
      .update(webhookDeliveries)
      .set({ status: 'failed', lastError: 'Webhook đang tắt', nextAttemptAt: null })
      .where(eq(webhookDeliveries.id, delivery.id))
    return
  }
  const outcome = await send(claimed, services)
  await record(services.db, claimed, outcome)
  log[outcome.ok ? 'info' : 'warn'](
    {
      traceId: event.traceId,
      webhookId: webhook.id,
      deliveryId: delivery.id,
      event: event.type,
      attempt: delivery.attempts,
      status: outcome.status,
      ...(outcome.ok ? {} : { reason: outcome.error }),
    },
    outcome.ok ? 'đã gửi webhook' : 'gửi webhook lỗi',
  )
}
