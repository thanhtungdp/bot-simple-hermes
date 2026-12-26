import type { AutomationTrigger, EventPayload } from '@simple/contracts'
import { type Db, dataAutomationRuns, dataAutomations, type Tx } from '@simple/db'
import { and, count, eq, gt, inArray, lte } from 'drizzle-orm'
import type { DomainEvent, Subscriber } from '../../platform/dispatcher'
import type { AutomationRow } from './automations.repo'
import { localDay, nextRun } from './schedule'

/** Nhiều hơn chừng này trong một giờ thì gần như chắc là hai phần mềm đang gọi nhau vòng tròn. */
export const MAX_RUNS_PER_HOUR = 200
const HOUR_MS = 3_600_000

type Changed = EventPayload<'records.changed'>

/** Các dòng trong sự kiện mà tự động hóa này quan tâm. */
function wantedRows(trigger: AutomationTrigger, event: Changed): string[] {
  if (event.imported || trigger.type !== event.action) return []
  if (trigger.type !== 'updated' || trigger.field === null) return event.recordIds
  const { field } = trigger
  return (event.changed ?? [])
    .filter(({ fieldIds }) => fieldIds.includes(field))
    .map(({ recordId }) => recordId)
}

/** Bot sửa dòng thì không giao việc lại cho bot, để không thành vòng lặp tốn tiền. */
const answersBot = ({ actions }: AutomationRow, { by }: Changed) =>
  by?.kind === 'bot' && actions.some(({ type }) => type === 'bot')

async function recentRuns(tx: Tx, ids: readonly string[]) {
  const rows = await tx
    .select({ id: dataAutomationRuns.automationId, count: count() })
    .from(dataAutomationRuns)
    .where(
      and(
        inArray(dataAutomationRuns.automationId, [...ids]),
        gt(dataAutomationRuns.createdAt, new Date(Date.now() - HOUR_MS)),
      ),
    )
    .groupBy(dataAutomationRuns.automationId)
  return new Map(rows.map((row) => [row.id, row.count]))
}

export const queueAutomations: Subscriber = async (tx, events) => {
  const changes = events.filter(
    (event): event is DomainEvent & { payload: Changed } => event.type === 'records.changed',
  )
  if (changes.length === 0) return
  const tableIds = [...new Set(changes.map(({ payload }) => payload.tableId))]
  const automations = (await tx
    .select()
    .from(dataAutomations)
    .where(
      and(eq(dataAutomations.enabled, true), inArray(dataAutomations.tableId, tableIds)),
    )) as AutomationRow[]
  if (automations.length === 0) return
  const recent = await recentRuns(
    tx,
    automations.map(({ id }) => id),
  )
  const rows: (typeof dataAutomationRuns.$inferInsert)[] = []
  for (const { id: cause, payload } of changes) {
    for (const automation of automations) {
      if (automation.tableId !== payload.tableId || answersBot(automation, payload)) continue
      const recordIds = wantedRows(automation.trigger, payload)
      if (recordIds.length === 0) continue
      const used = (recent.get(automation.id) ?? 0) + 1
      recent.set(automation.id, used)
      // Dòng đầu tiên quá mức ghi lại lý do, các dòng sau bỏ hẳn để nhật ký không phình ra.
      if (used > MAX_RUNS_PER_HOUR + 1) continue
      rows.push({
        automationId: automation.id,
        cause,
        recordIds,
        ...(used > MAX_RUNS_PER_HOUR && {
          status: 'skipped' as const,
          error: `Đã chạy quá ${MAX_RUNS_PER_HOUR} lần trong một giờ`,
        }),
      })
    }
  }
  if (rows.length > 0) await tx.insert(dataAutomationRuns).values(rows).onConflictDoNothing()
}

/** Tới giờ thì xếp lượt chạy của hôm nay. Hai Worker cùng chạy cũng chỉ có một lượt. */
export const queueDatedAutomations = (db: Db, now = new Date()) =>
  db.transaction(async (tx) => {
    const due = (await tx
      .select()
      .from(dataAutomations)
      .where(and(eq(dataAutomations.enabled, true), lte(dataAutomations.nextAt, now)))
      .limit(50)
      .for('update', { skipLocked: true })) as AutomationRow[]
    for (const { id, trigger } of due) {
      await tx
        .insert(dataAutomationRuns)
        .values({ automationId: id, cause: localDay(now) })
        .onConflictDoNothing()
      await tx
        .update(dataAutomations)
        .set({ nextAt: nextRun(trigger, now) })
        .where(eq(dataAutomations.id, id))
    }
    return due.length
  })
