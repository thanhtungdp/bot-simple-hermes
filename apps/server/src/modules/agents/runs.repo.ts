import { ACTIVE_RUN_STATUSES, type Run } from '@simple/contracts'
import { agentRuns, approvals, type Db, runSteps, type Tx } from '@simple/db'
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm'

type RunRow = typeof agentRuns.$inferSelect

async function hydrate(db: Db | Tx, rows: RunRow[]): Promise<Run[]> {
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.id)
  const [steps, prompts] = await Promise.all([
    db.select().from(runSteps).where(inArray(runSteps.runId, ids)).orderBy(asc(runSteps.id)),
    db
      .select()
      .from(approvals)
      .where(and(inArray(approvals.runId, ids), isNull(approvals.decidedAt)))
      .orderBy(asc(approvals.id)),
  ])
  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversationId,
    agentId: row.agentId,
    triggerMessageId: row.triggerMessageId,
    status: row.status,
    error: row.error,
    steps: steps.filter((step) => step.runId === row.id),
    approval: prompts.find((prompt) => prompt.runId === row.id) ?? null,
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
