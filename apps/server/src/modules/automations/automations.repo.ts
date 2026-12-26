import type {
  Automation,
  AutomationAction,
  AutomationRun,
  AutomationTrigger,
  Filter,
} from '@simple/contracts'
import { dataAutomationRuns, dataAutomations, type Tx, users, webhooks } from '@simple/db'
import { and, asc, desc, eq, inArray, lt } from 'drizzle-orm'
import { notFound } from '../../kernel/errors'

export type StoredAction =
  Exclude<AutomationAction, { type: 'webhook' }> | { type: 'webhook'; webhookId: string }

export type AutomationRow = Omit<
  typeof dataAutomations.$inferSelect,
  'trigger' | 'filter' | 'actions'
> & { trigger: AutomationTrigger; filter: Filter; actions: StoredAction[] }

const toRun = (row: typeof dataAutomationRuns.$inferSelect): AutomationRun => ({
  id: row.id,
  status: row.status,
  test: row.test,
  count: row.count,
  error: row.error,
  createdAt: row.createdAt.toISOString(),
})

export const webhookIds = (actions: readonly StoredAction[]) =>
  actions.flatMap((action) => (action.type === 'webhook' ? action.webhookId : []))

/** Địa chỉ của các webhook mà tự động hóa đang dùng. */
export async function urlsOf(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map()
  const rows = await tx
    .select({ id: webhooks.id, url: webhooks.url })
    .from(webhooks)
    .where(inArray(webhooks.id, [...ids]))
  return new Map(rows.map(({ id, url }) => [id, url]))
}

/** Địa chỉ webhook thường chứa khóa, nên người không quản lý webhook chỉ thấy tên máy chủ. */
export const maskUrl = (url: string) => `${new URL(url).origin}/…`

async function lastRuns(tx: Tx, ids: readonly string[]) {
  const rows = await tx
    .selectDistinctOn([dataAutomationRuns.automationId])
    .from(dataAutomationRuns)
    .where(inArray(dataAutomationRuns.automationId, [...ids]))
    .orderBy(dataAutomationRuns.automationId, desc(dataAutomationRuns.createdAt))
  return new Map(rows.map((row) => [row.automationId, toRun(row)]))
}

export async function toAutomations(
  tx: Tx,
  rows: readonly AutomationRow[],
  { fullUrls }: { fullUrls: boolean },
): Promise<Automation[]> {
  if (rows.length === 0) return []
  const urls = await urlsOf(
    tx,
    rows.flatMap(({ actions }) => webhookIds(actions)),
  )
  const runs = await lastRuns(
    tx,
    rows.map(({ id }) => id),
  )
  const owners = new Map(
    (
      await tx
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(
          inArray(
            users.id,
            rows.flatMap(({ ownerId }) => ownerId ?? []),
          ),
        )
    ).map(({ id, name }) => [id, name]),
  )
  return rows.map(({ id, tableId, name, enabled, trigger, filter, actions, ownerId }) => ({
    id,
    tableId,
    name,
    enabled,
    trigger,
    filter,
    actions: actions.flatMap((action): AutomationAction[] => {
      if (action.type !== 'webhook') return [action]
      const url = urls.get(action.webhookId)
      return url ? [{ type: 'webhook', url: fullUrls ? url : maskUrl(url) }] : []
    }),
    ownerName: owners.get(ownerId ?? '') ?? null,
    lastRun: runs.get(id) ?? null,
  }))
}

export const findAutomations = async (tx: Tx, tableId: string) =>
  (await tx
    .select()
    .from(dataAutomations)
    .where(eq(dataAutomations.tableId, tableId))
    .orderBy(asc(dataAutomations.id))) as AutomationRow[]

export async function getAutomation(tx: Tx, id: string, { lock = false } = {}) {
  const query = tx.select().from(dataAutomations).where(eq(dataAutomations.id, id))
  const [row] = lock ? await query.for('update') : await query
  if (!row) throw notFound('tự động hóa')
  return row as AutomationRow
}

export async function findRuns(tx: Tx, query: { id: string; before?: string; limit: number }) {
  const rows = await tx
    .select()
    .from(dataAutomationRuns)
    .where(
      and(
        eq(dataAutomationRuns.automationId, query.id),
        query.before ? lt(dataAutomationRuns.id, query.before) : undefined,
      ),
    )
    .orderBy(desc(dataAutomationRuns.id))
    .limit(query.limit)
  return rows.map(toRun)
}
