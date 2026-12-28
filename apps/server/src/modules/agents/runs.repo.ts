import { ACTIVE_RUN_STATUSES, type Run } from '@simple/contracts'
import {
  agentRuns,
  agentServers,
  agents,
  approvals,
  type Db,
  members,
  messages,
  runSteps,
  type Tx,
} from '@simple/db'
import { and, asc, desc, eq, gt, inArray, isNull, ne, not, or, sql } from 'drizzle-orm'
import { reachable } from '../machines'

const TITLE_LENGTH = 160
const MAX_ACTIVE = 200
/** Xin đọc thêm dòng vẫn chờ được sau khi bot trả lời xong, nhưng không chờ mãi. */
const ROWS_WAIT_MS = 24 * 3_600_000

/** Yêu cầu chưa ai trả lời và còn hiệu lực. */
export const isOpenApproval = () =>
  and(
    isNull(approvals.decidedAt),
    or(ne(approvals.kind, 'rows'), gt(approvals.createdAt, new Date(Date.now() - ROWS_WAIT_MS))),
  )

type RunRow = typeof agentRuns.$inferSelect

/** Những bot nằm trên máy đang tắt. */
async function findUnreachable(db: Db | Tx, agentIds: string[]) {
  const rows = await db
    .select({ id: agents.id })
    .from(agents)
    .innerJoin(agentServers, eq(agentServers.id, agents.serverId))
    .where(and(inArray(agents.id, agentIds), not(reachable())))
  return new Set(rows.map(({ id }) => id))
}

async function hydrate(db: Db | Tx, rows: RunRow[]): Promise<Run[]> {
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.id)
  // Lần lượt, vì trong một giao dịch chỉ có một kết nối.
  const steps = await db
    .select()
    .from(runSteps)
    .where(inArray(runSteps.runId, ids))
    .orderBy(asc(runSteps.id))
  const prompts = await db
    .select()
    .from(approvals)
    .where(and(inArray(approvals.runId, ids), isOpenApproval()))
    .orderBy(asc(approvals.id))
  const triggerIds = rows.map((row) => row.triggerMessageId)
  const triggers = await db
    .select({
      id: messages.id,
      topicId: messages.topicId,
      title: sql<string>`left(${messages.text}, ${TITLE_LENGTH})`,
    })
    .from(messages)
    .where(inArray(messages.id, triggerIds))
  const waiting = rows.filter(({ status }) => status === 'queued').map(({ agentId }) => agentId)
  const off = waiting.length === 0 ? new Set() : await findUnreachable(db, waiting)
  const byId = new Map(triggers.map((message) => [message.id, message]))
  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversationId,
    agentId: row.agentId,
    triggerMessageId: row.triggerMessageId,
    threadId: row.threadId,
    topicId: byId.get(row.triggerMessageId)?.topicId ?? null,
    requestedBy: row.requestedBy,
    title: byId.get(row.triggerMessageId)?.title ?? '',
    status: row.status,
    error: row.error,
    steps: steps.filter((step) => step.runId === row.id),
    approval: prompts.find((prompt) => prompt.runId === row.id) ?? null,
    machineOff: row.status === 'queued' && off.has(row.agentId),
    mergedInto: row.mergedInto,
    createdAt: row.createdAt.toISOString(),
  }))
}

export async function findRun(db: Db | Tx, id: string): Promise<Run | undefined> {
  const rows = await db.select().from(agentRuns).where(eq(agentRuns.id, id))
  return (await hydrate(db, rows))[0]
}

export async function findRuns(
  tx: Tx,
  query: { conversationId: string; active: boolean; limit: number },
) {
  const rows = await tx
    .select()
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.conversationId, query.conversationId),
        query.active ? inArray(agentRuns.status, [...ACTIVE_RUN_STATUSES]) : undefined,
      ),
    )
    .orderBy(desc(agentRuns.id))
    .limit(query.limit)
  return hydrate(tx, rows.reverse())
}

export async function findActiveRunsOf(tx: Tx, userId: string): Promise<Run[]> {
  const mine = tx
    .select({ id: members.conversationId })
    .from(members)
    .where(and(eq(members.userId, userId), eq(members.hidden, false)))
  const rows = await tx
    .select()
    .from(agentRuns)
    .where(
      and(
        inArray(agentRuns.conversationId, mine),
        inArray(agentRuns.status, [...ACTIVE_RUN_STATUSES]),
      ),
    )
    .orderBy(asc(agentRuns.id))
    .limit(MAX_ACTIVE)
  return hydrate(tx, rows)
}
