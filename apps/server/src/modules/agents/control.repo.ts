import type { Run } from '@simple/contracts'
import { agentRuns, approvals, runSteps, type Tx } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import { notifyLive } from '../../platform/live'
import { assertMember } from '../../platform/membership'
import { findRun } from './runs.repo'

type RunRow = typeof agentRuns.$inferSelect

async function reload(tx: Tx, id: string): Promise<Run> {
  const run = await findRun(tx, id)
  if (!run) throw notFound('lượt chạy')
  await notifyLive(tx, { type: 'run', conversationId: run.conversationId, runId: id })
  await notifyLive(tx, { type: 'control', runId: id })
  return run
}

export async function getOwnRun(tx: Tx, id: string, userId: string): Promise<RunRow> {
  const [row] = await tx.select().from(agentRuns).where(eq(agentRuns.id, id)).for('update')
  if (!row) throw notFound('lượt chạy')
  await assertMember(tx, row.conversationId, userId)
  return row
}

/** Chưa chạy thì hủy ngay. Đang chạy thì Worker báo máy chủ bot dừng. */
export async function requestStop(tx: Tx, run: RunRow): Promise<Run> {
  const now = new Date()
  if (run.status === 'queued') {
    await tx
      .update(agentRuns)
      .set({ status: 'stopped', finishedAt: now })
      .where(eq(agentRuns.id, run.id))
  } else if (!run.finishedAt) {
    await tx.update(agentRuns).set({ stopRequestedAt: now }).where(eq(agentRuns.id, run.id))
  }
  return reload(tx, run.id)
}

export async function requeueRun(tx: Tx, run: RunRow): Promise<Run> {
  if (run.status !== 'failed' && run.status !== 'stopped') {
    throw new AppError('conflict', 'Chỉ chạy lại được lượt bị lỗi hoặc đã dừng')
  }
  await tx.delete(runSteps).where(eq(runSteps.runId, run.id))
  await tx.delete(approvals).where(eq(approvals.runId, run.id))
  await tx
    .update(agentRuns)
    .set({
      status: 'queued',
      attempt: run.attempt + 1,
      externalId: null,
      error: null,
      stopRequestedAt: null,
      leaseUntil: null,
      startedAt: null,
      finishedAt: null,
    })
    .where(eq(agentRuns.id, run.id))
  return reload(tx, run.id)
}

export async function recordDecision(
  tx: Tx,
  input: { id: string; decision: string; userId: string },
) {
  const [approval] = await tx.select().from(approvals).where(eq(approvals.id, input.id))
  if (!approval) throw notFound('yêu cầu duyệt')
  const run = await getOwnRun(tx, approval.runId, input.userId)
  if (run.finishedAt) throw new AppError('conflict', 'Lượt này đã kết thúc')
  if (approval.choices.length > 0 && !approval.choices.includes(input.decision)) {
    throw new AppError('bad_request', 'Lựa chọn không có trong yêu cầu')
  }
  const updated = await tx
    .update(approvals)
    .set({ decision: input.decision, decidedBy: input.userId, decidedAt: new Date() })
    .where(and(eq(approvals.id, input.id), isNull(approvals.decidedAt)))
    .returning({ id: approvals.id })
  if (updated.length === 0) throw new AppError('conflict', 'Yêu cầu này đã có người trả lời')
  return { run: await reload(tx, run.id), approval }
}
