import { OK, Ok } from '@simple/contracts'
import { type Db, dataAutomationRuns, dataAutomations, users } from '@simple/db'
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { AppError } from '../../kernel/errors'
import { execute } from '../../kernel/execute'
import { defineOperation } from '../../kernel/operation'
import type { Principal } from '../../kernel/principal'
import type { Logger } from '../../platform/logger'
import { createLoop } from '../../platform/loop'
import { permissionsOf } from '../../platform/permissions'
import type { Services } from '../../platform/services'
import { type AutomationRow, getAutomation } from './automations.repo'
import { perform } from './perform'
import { localDay } from './schedule'

const LEASE_MS = 60_000
const MAX_ATTEMPTS = 3

type Run = typeof dataAutomationRuns.$inferSelect

/**
 * Thao tác nội bộ, chỉ Worker gọi. Tin nhắn, việc giao cho bot, webhook và dấu "đã chạy" nằm trong
 * một giao dịch, nên hoặc xong hết đúng một lần, hoặc chưa có gì.
 */
export const runAutomation = defineOperation({
  name: 'automations.run',
  summary: 'Chạy một lượt tự động hóa đang chờ',
  kind: 'mutation',
  input: z.object({ id: z.uuid(), runId: z.uuid() }),
  output: Ok,
  permission: 'data.read',
  emits: ['message.created', 'automation.triggered', 'topic.created'],
  handler: async (ctx, { id, runId }) => {
    const [run] = await ctx.tx
      .select()
      .from(dataAutomationRuns)
      .where(and(eq(dataAutomationRuns.id, runId), eq(dataAutomationRuns.status, 'pending')))
      .for('update')
    if (!run) return OK
    const automation = await getAutomation(ctx.tx, id)
    const count = await perform(ctx, automation, {
      recordIds: run.recordIds,
      day: localDay(run.createdAt),
      test: run.test,
    })
    await ctx.tx
      .update(dataAutomationRuns)
      .set({ status: count > 0 ? 'done' : 'skipped', count, error: null })
      .where(eq(dataAutomationRuns.id, runId))
    return OK
  },
})

/** Đọc lại quyền của người tạo mỗi lần chạy, nên thu quyền là tự động hóa dừng theo. */
async function ownerOf(db: Db, { ownerId }: AutomationRow): Promise<Principal> {
  const [user] = ownerId
    ? await db
        .select()
        .from(users)
        .where(and(eq(users.id, ownerId), isNull(users.disabledAt)))
    : []
  if (!user)
    throw new AppError('forbidden', 'Người tạo không còn dùng Simple, cần người khác lưu lại')
  return {
    kind: 'user',
    id: user.id,
    userId: user.id,
    name: user.name,
    permissions: await permissionsOf(db, user),
  }
}

async function claimRuns(db: Db, limit = 20): Promise<Run[]> {
  const due = db
    .select({ id: dataAutomationRuns.id })
    .from(dataAutomationRuns)
    .where(
      and(
        eq(dataAutomationRuns.status, 'pending'),
        lte(dataAutomationRuns.nextAttemptAt, new Date()),
      ),
    )
    .orderBy(asc(dataAutomationRuns.id))
    .limit(limit)
    .for('update', { skipLocked: true })
  const rows = await db
    .update(dataAutomationRuns)
    .set({
      attempts: sql`${dataAutomationRuns.attempts} + 1`,
      nextAttemptAt: new Date(Date.now() + LEASE_MS),
    })
    .where(inArray(dataAutomationRuns.id, due))
    .returning()
  return rows.sort((a, b) => (a.id < b.id ? -1 : 1))
}

const settle = (db: Db, id: string, values: Partial<Run>) =>
  db.update(dataAutomationRuns).set(values).where(eq(dataAutomationRuns.id, id))

async function attempt(services: Services, log: Logger, run: Run) {
  const { db } = services
  const [row] = await db
    .select()
    .from(dataAutomations)
    .where(eq(dataAutomations.id, run.automationId))
  if (!row) return
  if (!row.enabled && !run.test) {
    await settle(db, run.id, { status: 'skipped', error: 'Đang tắt' })
    return
  }
  try {
    const principal = await ownerOf(db, row as AutomationRow)
    const input = { id: row.id, runId: run.id }
    await execute(services, runAutomation, input, {
      principal,
      source: 'system',
      traceId: run.id,
      log,
    })
  } catch (error) {
    // Lỗi nói được cho người dùng thì chạy lại cũng vậy. Lỗi khác thì thử lại vài lần.
    const known = error instanceof AppError
    const over = known || run.attempts >= MAX_ATTEMPTS
    log.warn({ err: known ? undefined : error, automationId: row.id }, 'tự động hóa lỗi')
    await settle(db, run.id, {
      ...(over && { status: 'failed' as const }),
      error: known ? error.message : 'Lỗi máy chủ',
      nextAttemptAt: new Date(Date.now() + run.attempts * 30_000),
    })
  }
}

/** Chạy lần lượt, để hai thay đổi liền nhau của một dòng ra tin đúng thứ tự. */
export const createAutomationRunner = (services: Services, log: Logger) =>
  createLoop(async () => {
    for (;;) {
      const due = await claimRuns(services.db)
      if (due.length === 0) return
      for (const run of due) await attempt(services, log, run)
    }
  })
