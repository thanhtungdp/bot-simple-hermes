import { type AgentServerKind, Message } from '@simple/contracts'
import {
  agentRuns,
  agentServers,
  agents,
  conversations,
  type Db,
  messages,
  type Tx,
} from '@simple/db'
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
import type { Services } from '../../../platform/services'
import { recordNote } from '../../comments'
import { filesOfMessages } from '../../files'
import { reachable } from '../../machines'
import { adapterFor } from '../adapters'
import { runCodeNote } from '../asker'
import { requestStop } from '../control.repo'
import { buildInput } from './channel-input'
import { reactToStart } from './reactions'
import { findTargets } from './targets'

const CLAIM_LOCK = 727_003
export const LEASE_MS = 60_000
const REVIEW_NOTE =
  '[A person must approve every file you produce here. Do not send files to anyone outside until you are told they are approved.]\n\n'

const READS_ALL_NOTE =
  '[A person approved reading more rows for this request. Do the task again in full, with no row limit.]\n\n'

const SPOKEN_NOTE =
  '[Live voice call. The words below were transcribed from speech, so expect misheard words: infer the likely meaning, and confirm before acting on anything that matters. Your reply will be read aloud. Answer in the language of the speaker, in a few short spoken sentences, without markdown, lists, tables, links or emoji. If the result is long, say the gist and offer to write the rest in the chat.]\n\n'

/** Tin của người gửi thành một lượt việc cho mỗi bot được giao. */
export const queueRuns: Subscriber = async (tx, events) => {
  for (const event of events) {
    if (event.type !== 'message.created') continue
    const message = Message.parse(event.payload)
    if (message.sender.kind !== 'user') continue
    const { bots, threadId } = await findTargets(tx, message)
    for (const agent of bots) {
      const { id: agentId, memory, busyMode } = agent
      const { conversationId, topicId } = message
      const lane = memory === 'channel' ? conversationId : (threadId ?? topicId ?? conversationId)
      const work = { agentId, lane, requestedBy: message.sender.id }
      if (busyMode === 'interrupt') await stopEarlier(tx, work)
      const [run] = await tx
        .insert(agentRuns)
        .values({
          ...work,
          conversationId,
          triggerMessageId: message.id,
          threadId,
        })
        .onConflictDoNothing()
        .returning({ id: agentRuns.id })
      if (!run) continue
      await reactToStart(tx, agent, message.id)
      await notifyLive(tx, { type: 'run', conversationId, runId: run.id })
    }
  }
}

/** Bot bỏ việc cũ để làm việc mới. Chỉ bỏ việc của chính người vừa nhắn, không đụng việc người khác. */
async function stopEarlier(
  tx: Tx,
  { agentId, lane, requestedBy }: { agentId: string; lane: string; requestedBy: string | null },
) {
  if (!requestedBy) return
  const earlier = await tx
    .select()
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.agentId, agentId),
        eq(agentRuns.lane, lane),
        eq(agentRuns.requestedBy, requestedBy),
        isNull(agentRuns.finishedAt),
      ),
    )
    .for('update')
  for (const run of earlier) await requestStop(tx, run)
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
          // Máy đang tắt thì tin nằm chờ, máy bật lại là bot trả lời.
          reachable(),
          or(isNull(agentRuns.leaseUntil), lte(agentRuns.leaseUntil, now)),
          sql`not exists (
            select 1 from ${agentRuns} as ${sql.identifier('earlier')}
            where ${earlier.agentId} = ${agentRuns.agentId}
              and ${earlier.lane} = ${agentRuns.lane}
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

interface Asked {
  message: typeof messages.$inferSelect
  agent: { id: string }
  server: { kind: AgentServerKind }
}

/**
 * File của tin giao việc, và của tin đang được trích dẫn nếu bot chưa tự làm ra nó. Máy chủ bot chỉ
 * nhận chữ thì bỏ file của tin trích dẫn, để câu hỏi vẫn tới nơi.
 */
async function filesFor(db: Db, { message, agent, server }: Asked) {
  const { id, replyToId } = message
  const [quoted] =
    replyToId && !adapterFor(server.kind).textOnly
      ? await db
          .select({ id: messages.id, senderId: messages.senderId })
          .from(messages)
          .where(eq(messages.id, replyToId))
      : []
  const wanted = quoted && quoted.senderId !== agent.id ? [quoted.id, id] : [id]
  const files = await filesOfMessages(db, wanted)
  return wanted.flatMap((messageId) => files.get(messageId) ?? [])
}

export async function loadRun(services: Pick<Services, 'db' | 'secrets'>, id: string) {
  const { db } = services
  const [row] = await db
    .select({
      run: agentRuns,
      agent: agents,
      server: agentServers,
      message: messages,
      kind: conversations.kind,
    })
    .from(agentRuns)
    .innerJoin(conversations, eq(conversations.id, agentRuns.conversationId))
    .innerJoin(agents, eq(agents.id, agentRuns.agentId))
    .innerJoin(agentServers, eq(agentServers.id, agents.serverId))
    .innerJoin(messages, eq(messages.id, agentRuns.triggerMessageId))
    .where(eq(agentRuns.id, id))
  if (!row) throw new Error(`Không còn lượt chạy ${id}`)
  const files = await filesFor(db, row)
  const [last] = await db
    .select({ externalId: agentRuns.externalId, triggerId: agentRuns.triggerMessageId })
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.lane, row.run.lane),
        eq(agentRuns.agentId, row.run.agentId),
        lt(agentRuns.id, id),
        isNotNull(agentRuns.externalId),
      ),
    )
    .orderBy(desc(agentRuns.id))
    .limit(1)
  const code = await runCodeNote(services, row.run)
  const note = await recordNote(db, row.run)
  const input = await buildInput(db, row.message, {
    previousTriggerId: last?.triggerId ?? null,
    // Topic chung cũng dùng mạch này, nhưng chỉ nhớ phần của nó khi bot nhớ riêng từng topic.
    wholeChannel: row.agent.memory === 'channel' && row.run.lane === row.run.conversationId,
  })
  return {
    ...row,
    input: `${row.agent.reviewFiles ? REVIEW_NOTE : ''}${row.message.spoken ? SPOKEN_NOTE : ''}${row.run.readsAll ? READS_ALL_NOTE : ''}${code}${note}${input}`,
    files,
    previous: last?.externalId ?? null,
  }
}

export type LoadedRun = Awaited<ReturnType<typeof loadRun>>
