import { Message } from '@simple/contracts'
import { agentRuns, agentServers, agents, type Db, messages } from '@simple/db'
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Subscriber } from '../../../platform/dispatcher'
import { notifyLive } from '../../../platform/live'
import { filesOfMessages } from '../../files'
import { buildInput } from './channel-input'
import { findTargets } from './targets'

const CLAIM_LOCK = 727_003
export const LEASE_MS = 60_000

/** Tin của người gửi thành một lượt việc cho mỗi bot được giao. */
export const queueRuns: Subscriber = async (tx, events) => {
  for (const event of events) {
    if (event.type !== 'message.created') continue
    const message = Message.parse(event.payload)
    if (message.sender.kind !== 'user') continue
    const { agentIds, threadId } = await findTargets(tx, message)
    for (const agentId of agentIds) {
      const [run] = await tx
        .insert(agentRuns)
        .values({
          conversationId: message.conversationId,
          agentId,
          triggerMessageId: message.id,
          threadId,
          requestedBy: message.sender.id,
        })
        .onConflictDoNothing()
        .returning({ id: agentRuns.id })
      if (!run) continue
      const { conversationId } = message
      await notifyLive(tx, { type: 'run', conversationId, runId: run.id })
    }
  }
}

const inProgress = ['running', 'waiting'] as const

/**
 * Nhận các lượt được phép chạy: mỗi bot làm một lượt trong mỗi mạch trò chuyện, đúng thứ tự,
 * và không vượt giới hạn của từng máy chủ. Lượt đang chạy mà Worker cũ đã chết cũng được nhận lại tại đây.
 */
export function claimRuns(db: Db): Promise<string[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${CLAIM_LOCK})`)
    const now = new Date()
    const lease = new Date(now.getTime() + LEASE_MS)

    const orphans = await tx
      .update(agentRuns)
      .set({ leaseUntil: lease })
      .where(and(inArray(agentRuns.status, [...inProgress]), lt(agentRuns.leaseUntil, now)))
      .returning({ id: agentRuns.id })

    const load = await tx
      .select({ serverId: agents.serverId, running: count() })
      .from(agentRuns)
      .innerJoin(agents, eq(agents.id, agentRuns.agentId))
      .where(inArray(agentRuns.status, [...inProgress]))
      .groupBy(agents.serverId)
    const running = new Map(load.map((row) => [row.serverId, row.running]))

    const earlier = alias(agentRuns, 'earlier')
    const candidates = await tx
      .select({
        id: agentRuns.id,
        serverId: agents.serverId,
        limit: agentServers.maxConcurrentRuns,
      })
      .from(agentRuns)
      .innerJoin(agents, eq(agents.id, agentRuns.agentId))
      .innerJoin(agentServers, eq(agentServers.id, agents.serverId))
      .where(
        and(
          eq(agentRuns.status, 'queued'),
          or(isNull(agentRuns.leaseUntil), lte(agentRuns.leaseUntil, now)),
          sql`not exists (
            select 1 from ${agentRuns} as ${sql.identifier('earlier')}
            where ${earlier.conversationId} = ${agentRuns.conversationId}
              and ${earlier.agentId} = ${agentRuns.agentId}
              and ${earlier.threadId} is not distinct from ${agentRuns.threadId}
              and (${earlier.status} in ('running', 'waiting')
                or (${earlier.status} = 'queued' and ${earlier.id} < ${agentRuns.id}))
          )`,
        ),
      )
      .orderBy(asc(agentRuns.id))
      .limit(100)

    const picked: string[] = []
    for (const candidate of candidates) {
      const active = running.get(candidate.serverId) ?? 0
      if (active >= candidate.limit) continue
      running.set(candidate.serverId, active + 1)
      picked.push(candidate.id)
    }
    if (picked.length > 0) {
      await tx
        .update(agentRuns)
        .set({ status: 'running', startedAt: now, leaseUntil: lease })
        .where(inArray(agentRuns.id, picked))
    }
    return [...orphans.map((row) => row.id), ...picked]
  })
}

export async function loadRun(db: Db, id: string) {
  const [row] = await db
    .select({ run: agentRuns, agent: agents, server: agentServers, message: messages })
    .from(agentRuns)
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .innerJoin(agentServers, eq(agentServers.id, agents.serverId))
    .innerJoin(messages, eq(messages.id, agentRuns.triggerMessageId))
    .where(eq(agentRuns.id, id))
  if (!row) throw new Error(`Không còn lượt chạy ${id}`)
  const files = await filesOfMessages(db, [row.run.triggerMessageId])
  const [last] = await db
    .select({ externalId: agentRuns.externalId, triggerId: agentRuns.triggerMessageId })
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.conversationId, row.run.conversationId),
        eq(agentRuns.agentId, row.run.agentId),
        sql`${agentRuns.threadId} is not distinct from ${row.run.threadId}`,
        lt(agentRuns.id, id),
        isNotNull(agentRuns.externalId),
      ),
    )
    .orderBy(desc(agentRuns.id))
    .limit(1)
  return {
    ...row,
    input: await buildInput(db, row.message, last?.triggerId ?? null),
    files: files.get(row.run.triggerMessageId) ?? [],
    previous: last?.externalId ?? null,
  }
}

export type LoadedRun = Awaited<ReturnType<typeof loadRun>>
