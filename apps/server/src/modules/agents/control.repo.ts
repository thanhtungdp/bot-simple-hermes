import type { Run } from '@simple/contracts'
import { agentRuns, agents, approvals, runSteps, type Tx } from '@simple/db'
import { and, eq, isNull } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import { notifyLive } from '../../platform/live'
import { assertMember } from '../../platform/membership'
import { reactToEnd, reactToStart } from './runner/reactions'
import { findRun } from './runs.repo'

type RunRow = typeof agentRuns.$inferSelect

export async function reloadRun(tx: Tx, id: string): Promise<Run> {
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

async function agentOf(tx: Tx, { agentId }: RunRow) {
  const [agent] = await tx.select().from(agents).where(eq(agents.id, agentId))
  if (!agent) throw notFound('bot')
  return agent
}

/** Chưa chạy thì hủy ngay. Đang chạy thì Worker báo máy chủ bot dừng. */
export async function requestStop(tx: Tx, run: RunRow): Promise<Run> {
  const now = new Date()
  if (run.status === 'queued') {
    await tx
      .update(agentRuns)
      .set({ status: 'stopped', finishedAt: now })
      .where(eq(agentRuns.id, run.id))
    await reactToEnd(tx, await agentOf(tx, run), run.id, false)
  } else if (!run.finishedAt) {
    await tx.update(agentRuns).set({ stopRequestedAt: now }).where(eq(agentRuns.id, run.id))
  }
  return reloadRun(tx, run.id)
}

export async function requeueRun(tx: Tx, run: RunRow): Promise<Run> {
  if (run.status !== 'failed' && run.status !== 'stopped') {
    throw new AppError('conflict', 'Chỉ chạy lại được lượt bị lỗi hoặc đã dừng')
  }
  return restart(tx, run)
}

/** Giao lại việc cho bot từ đầu. */
async function restart(tx: Tx, run: RunRow): Promise<Run> {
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
      rowsRead: 0,
    })
    .where(eq(agentRuns.id, run.id))
  await reactToStart(tx, await agentOf(tx, run), run.triggerMessageId)
  return reloadRun(tx, run.id)
}

/** Được duyệt đọc thêm sau khi bot đã trả lời "đang chờ": giao lại đúng câu hỏi đó, bot tự làm tiếp. */
export async function resumeIfGranted(tx: Tx, runId: string) {
  const [granted] = await tx
    .select({ run: agentRuns })
    .from(approvals)
    .innerJoin(agentRuns, eq(agentRuns.id, approvals.runId))
    .where(
      and(
        eq(approvals.runId, runId),
        eq(approvals.kind, 'rows'),
        eq(approvals.decision, 'once'),
        isNull(approvals.deliveredAt),
      ),
    )
  if (granted?.run.status === 'completed') await restart(tx, granted.run)
}
