import type { PendingReview } from '@simple/contracts'
import { agentRuns, agents, type Db, messages, type Tx, users } from '@simple/db'
import { and, asc, eq, gt, isNull, or } from 'drizzle-orm'
import { AppError, notFound } from '../../kernel/errors'
import { toMessages } from '../chat'

const MAX_SHOWN = 100

/** Mọi tin có file đang chờ quản trị duyệt, kể cả ở nơi quản trị không tham gia. */
export async function findPendingReviews(tx: Tx): Promise<PendingReview[]> {
  const rows = await tx
    .select({ message: messages, agent: agents, requestedBy: users.name })
    .from(messages)
    .innerJoin(agentRuns, eq(agentRuns.id, messages.runId))
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .innerJoin(users, eq(users.id, agentRuns.requestedBy))
    .where(
      and(
        eq(messages.reviewStatus, 'waiting'),
        eq(agents.approver, 'managers'),
        or(isNull(messages.expiresAt), gt(messages.expiresAt, new Date())),
      ),
    )
    .orderBy(asc(messages.id))
    .limit(MAX_SHOWN)
  const full = await toMessages(
    tx,
    rows.map(({ message }) => message),
  )
  return rows.flatMap(({ agent, requestedBy }, index) => {
    const message = full[index]
    return message ? [{ message, agent, requestedBy }] : []
  })
}

export async function findReview(db: Db | Tx, messageId: string) {
  const [row] = await db
    .select({ message: messages, run: agentRuns, agent: agents })
    .from(messages)
    .innerJoin(agentRuns, eq(agentRuns.id, messages.runId))
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .where(eq(messages.id, messageId))
  return row
}

/** Chỉ người đầu tiên quyết định được. */
export async function closeReview(
  tx: Tx,
  messageId: string,
  { approve, by }: { approve: boolean; by: string },
) {
  const [row] = await tx
    .update(messages)
    .set({
      reviewStatus: approve ? 'approved' : 'returned',
      reviewedBy: by,
      reviewedAt: new Date(),
    })
    .where(and(eq(messages.id, messageId), eq(messages.reviewStatus, 'waiting')))
    .returning()
  if (!row) throw new AppError('conflict', 'File này đã có người duyệt')
  const [message] = await toMessages(tx, [row])
  if (!message) throw notFound('tin nhắn')
  return message
}
