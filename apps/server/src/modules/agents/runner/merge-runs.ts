import { AgentError } from '@simple/agent-core'
import { agentRuns, agentServers, agents, type Db, messages } from '@simple/db'
import { and, asc, eq, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { notifyLive } from '../../../platform/live'
import type { Logger } from '../../../platform/logger'
import type { Services } from '../../../platform/services'
import { filesOfMessages } from '../../files'
import { adapterFor, endpointOf } from '../adapters'
import { withQuote } from './channel-input'

const RETRY_MS = 5_000
const waiting = alias(agentRuns, 'waiting')

/** Tin mới của cùng một người, tới lúc bot đang làm việc cũ trong cùng một mạch. */
const findMergeable = (db: Db) =>
  db
    .select({
      run: waiting,
      into: agentRuns,
      agent: agents,
      server: agentServers,
      message: messages,
    })
    .from(waiting)
    .innerJoin(agents, eq(agents.id, waiting.agentId))
    .innerJoin(agentServers, eq(agentServers.id, agents.serverId))
    .innerJoin(messages, eq(messages.id, waiting.triggerMessageId))
    .innerJoin(
      agentRuns,
      and(
        eq(agentRuns.agentId, waiting.agentId),
        eq(agentRuns.lane, waiting.lane),
        eq(agentRuns.requestedBy, waiting.requestedBy),
        eq(agentRuns.status, 'running'),
        isNull(agentRuns.mergedInto),
        isNull(agentRuns.stopRequestedAt),
        isNotNull(agentRuns.externalId),
        lt(agentRuns.id, waiting.id),
      ),
    )
    .where(
      and(
        eq(waiting.status, 'queued'),
        eq(agents.busyMode, 'steer'),
        sql`(${waiting.leaseUntil} is null or ${waiting.leaseUntil} <= now())`,
      ),
    )
    .orderBy(asc(waiting.id))
    .limit(20)

/** Chen tin mới vào việc đang làm. Chen không được thì tin đó chờ tới lượt như thường. */
export async function mergeIntoRunning(services: Services, log: Logger) {
  const { db } = services
  for (const { run, into, agent, server, message } of await findMergeable(db)) {
    const { steer } = adapterFor(server.kind)
    const files = (await filesOfMessages(db, [message.id])).get(message.id)
    // File không chen được vào giữa chừng, nên tin có file luôn là một lượt riêng.
    if (!steer || files || !message.text) continue
    // Giữ chỗ trước, để không vừa chen vào vừa chạy riêng.
    const [held] = await db
      .update(agentRuns)
      .set({ leaseUntil: new Date(Date.now() + RETRY_MS) })
      .where(and(eq(agentRuns.id, run.id), eq(agentRuns.status, 'queued')))
      .returning({ id: agentRuns.id })
    if (!held) continue
    try {
      const endpoint = endpointOf(server, agent.profile, services)
      if (!(await steer(endpoint, into.externalId ?? '', await withQuote(db, message)))) continue
      const now = new Date()
      await db
        .update(agentRuns)
        .set({ status: 'completed', mergedInto: into.id, startedAt: now, finishedAt: now })
        .where(eq(agentRuns.id, run.id))
      const { id: runId, conversationId } = run
      await notifyLive(db, { type: 'run', conversationId, runId })
    } catch (error) {
      if (!(error instanceof AgentError)) throw error
      log.warn({ err: error, runId: run.id }, 'Chưa chen được tin vào việc đang làm')
    }
  }
}
