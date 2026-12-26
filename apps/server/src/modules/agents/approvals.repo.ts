import { ACTIVE_RUN_STATUSES, type PendingApproval } from '@simple/contracts'
import { agentRuns, agents, approvals, type Db, messages, type Tx, users } from '@simple/db'
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import { notifyLive } from '../../platform/live'
import { isMember } from '../../platform/membership'
import { findUsersWith } from '../../platform/permissions'
import { reloadRun, resumeIfGranted } from './control.repo'
import { isOpenApproval } from './runs.repo'

const TASK_LENGTH = 200

export const findApprovers = (db: Db | Tx) => findUsersWith(db, 'approvals.decide')

/** Mọi lệnh cần quản trị duyệt, kể cả trong cuộc nhắn riêng mà quản trị không ở trong đó. */
export async function findPendingApprovals(tx: Tx): Promise<PendingApproval[]> {
  const rows = await tx
    .select({
      approval: approvals,
      agent: agents,
      requestedBy: users.name,
      task: sql<string>`left(${messages.text}, ${TASK_LENGTH})`,
    })
    .from(approvals)
    .innerJoin(agentRuns, eq(agentRuns.id, approvals.runId))
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .innerJoin(messages, eq(messages.id, agentRuns.triggerMessageId))
    .innerJoin(users, eq(users.id, agentRuns.requestedBy))
    .where(
      and(
        isOpenApproval(),
        or(
          eq(approvals.kind, 'rows'),
          and(
            eq(approvals.kind, 'approval'),
            eq(agents.approver, 'managers'),
            inArray(agentRuns.status, [...ACTIVE_RUN_STATUSES]),
          ),
        ),
      ),
    )
    .orderBy(asc(approvals.id))
  return rows.map(({ approval, ...row }) => ({
    ...approval,
    ...row,
    createdAt: approval.createdAt.toISOString(),
  }))
}

/**
 * Câu hỏi thì người giao việc trả lời. Lệnh rủi ro thì tùy bot: người giao việc tự duyệt, hoặc
 * phải có quản trị. Khóa API cần quyền duyệt rõ ràng, để bot cầm khóa không tự duyệt cho mình.
 */
export async function assertDecider(
  { tx, principal, userId }: OperationContext,
  run: Pick<typeof agentRuns.$inferSelect, 'conversationId' | 'requestedBy'>,
  managed: boolean,
) {
  const member = await isMember(tx, run.conversationId, userId)
  const manager = principal.permissions.has('approvals.decide')
  if (!member && !(manager && managed)) throw notFound('yêu cầu duyệt')
  if (manager) return
  const requester = principal.kind === 'user' && run.requestedBy === userId
  if (!requester || managed) {
    throw new AppError(
      'forbidden',
      managed ? 'Việc này cần quản trị duyệt' : 'Chỉ người giao việc trả lời được',
    )
  }
}

async function assertCanDecide(
  ctx: OperationContext,
  run: typeof agentRuns.$inferSelect,
  { kind }: typeof approvals.$inferSelect,
  decision: string,
) {
  const [agent] = await ctx.tx.select().from(agents).where(eq(agents.id, run.agentId))
  const managed = kind === 'rows' || (kind === 'approval' && agent?.approver === 'managers')
  await assertDecider(ctx, run, managed)
  if (kind === 'rows' && run.requestedBy === ctx.userId) {
    throw new AppError('forbidden', 'Việc này cần một người khác duyệt')
  }
  if (ctx.principal.permissions.has('approvals.decide')) return
  if (kind === 'approval' && decision === 'always') {
    throw new AppError(
      'forbidden',
      'Chỉ quản trị cho phép vĩnh viễn được, vì nó áp dụng cho mọi người',
    )
  }
}

export async function recordDecision(
  ctx: OperationContext,
  { id, decision }: { id: string; decision: string },
) {
  const { tx, userId } = ctx
  const [approval] = await tx.select().from(approvals).where(eq(approvals.id, id))
  if (!approval) throw notFound('yêu cầu duyệt')
  const [run] = await tx
    .select()
    .from(agentRuns)
    .where(eq(agentRuns.id, approval.runId))
    .for('update')
  if (!run) throw notFound('lượt chạy')
  await assertCanDecide(ctx, run, approval, decision)
  const rows = approval.kind === 'rows'
  if (run.finishedAt && !rows) throw new AppError('conflict', 'Lượt này đã kết thúc')
  if (approval.choices.length > 0 && !approval.choices.includes(decision)) {
    throw new AppError('bad_request', 'Lựa chọn không có trong yêu cầu')
  }
  const updated = await tx
    .update(approvals)
    .set({ decision, decidedBy: userId, decidedAt: new Date() })
    .where(and(eq(approvals.id, id), isNull(approvals.decidedAt)))
    .returning({ id: approvals.id })
  if (updated.length === 0) throw new AppError('conflict', 'Yêu cầu này đã có người trả lời')
  if (rows && decision === 'once') {
    await tx.update(agentRuns).set({ readsAll: true }).where(eq(agentRuns.id, run.id))
    await resumeIfGranted(tx, run.id)
  }
  await notifyLive(tx, { type: 'approvals' })
  return { run: await reloadRun(tx, run.id), approval }
}
