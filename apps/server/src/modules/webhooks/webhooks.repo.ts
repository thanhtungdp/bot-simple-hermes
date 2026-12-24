import { randomBytes } from 'node:crypto'
import type { EventType, Webhook, WebhookDelivery } from '@simple/contracts'
import { type Tx, webhookDeliveries, webhooks } from '@simple/db'
import { and, desc, eq, lt } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'

type WebhookRow = typeof webhooks.$inferSelect

export const toWebhook = (row: WebhookRow): Webhook => ({
  id: row.id,
  name: row.name,
  url: row.url,
  events: row.events as EventType[],
  enabled: row.enabled,
  disabledReason: row.disabledReason,
  createdAt: row.createdAt.toISOString(),
})

export const toDelivery = (row: typeof webhookDeliveries.$inferSelect): WebhookDelivery => ({
  ...row,
  nextAttemptAt: row.nextAttemptAt?.toISOString() ?? null,
  deliveredAt: row.deliveredAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
})

export const newSigningSecret = () => `whsec_${randomBytes(32).toString('base64')}`

export async function insertWebhook(tx: Tx, values: typeof webhooks.$inferInsert) {
  const [row] = await tx.insert(webhooks).values(values).returning()
  if (!row) throw new Error('Không tạo được webhook')
  return toWebhook(row)
}

export async function findWebhooks(tx: Tx) {
  return (await tx.select().from(webhooks).orderBy(desc(webhooks.id))).map(toWebhook)
}

export async function getWebhook(tx: Tx, id: string) {
  const [row] = await tx.select().from(webhooks).where(eq(webhooks.id, id)).for('update')
  if (!row) throw notFound('webhook')
  return row
}

export async function patchWebhook(tx: Tx, id: string, values: Partial<WebhookRow>) {
  const [row] = await tx.update(webhooks).set(values).where(eq(webhooks.id, id)).returning()
  if (!row) throw notFound('webhook')
  return toWebhook(row)
}

export async function removeWebhook(tx: Tx, id: string) {
  const rows = await tx.delete(webhooks).where(eq(webhooks.id, id)).returning({ id: webhooks.id })
  if (rows.length === 0) throw notFound('webhook')
}

export async function findDeliveries(
  tx: Tx,
  query: { id: string; before?: string; limit: number },
) {
  const rows = await tx
    .select()
    .from(webhookDeliveries)
    .where(
      and(
        eq(webhookDeliveries.webhookId, query.id),
        query.before ? lt(webhookDeliveries.id, query.before) : undefined,
      ),
    )
    .orderBy(desc(webhookDeliveries.id))
    .limit(query.limit)
  return rows.map(toDelivery)
}
