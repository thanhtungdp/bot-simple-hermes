import type { AgentEvent, AgentPrompt } from '@simple/agent-core'
import { agentRuns, approvals, type Db, runSteps, type Tx, topics } from '@simple/db'
import { and, eq, isNull, ne, notInArray } from 'drizzle-orm'
import { notifyLive } from '../../../platform/live'
import { appendEvent } from '../../../platform/outbox'
import { appendMessage } from '../../chat'
import { resumeIfGranted } from '../control.repo'
import type { LoadedRun } from './queue'
import { reactToEnd } from './reactions'
import type { FinalOutcome } from './run-files'

const FINISHED = ['completed', 'failed', 'stopped'] as const
const MAX_ERROR = 500
const MAX_DETAIL = 500

export const notifyRun = (db: Db | Tx, { run }: LoadedRun) =>
  notifyLive(db, { type: 'run', conversationId: run.conversationId, runId: run.id })

const eventBase = ({ run }: LoadedRun) => ({
  runId: run.id,
  conversationId: run.conversationId,
  agentId: run.agentId,
})

/** Ghi đè theo mã của máy chủ bot, nên phát lại sự kiện không tạo ra bước trùng. */
export async function recordStep(
  db: Db,
  loaded: LoadedRun,
  step: Extract<AgentEvent, { type: 'step' }>,
) {
  const key = { runId: loaded.run.id, externalId: step.externalId }
  if (step.status === 'running') {
    await db
      .insert(runSteps)
      .values({
        ...key,
        status: 'running',
        label: step.label,
        detail: step.detail?.slice(0, MAX_DETAIL),
      })
      .onConflictDoNothing()
  } else {
    await db
      .update(runSteps)
      .set({ status: step.status })
      .where(and(eq(runSteps.runId, key.runId), eq(runSteps.externalId, key.externalId)))
  }
  await notifyRun(db, loaded)
}

export function recordPrompt(db: Db, loaded: LoadedRun, prompt: AgentPrompt) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(approvals)
      .values({ ...prompt, runId: loaded.run.id })
      .onConflictDoNothing()
      .returning({ id: approvals.id })
    if (!created) return
    await notifyLive(tx, { type: 'approvals' })
    await tx.update(agentRuns).set({ status: 'waiting' }).where(eq(agentRuns.id, loaded.run.id))
    await appendEvent(
      tx,
      'approval.requested',
      { ...eventBase(loaded), approvalId: created.id, title: prompt.title },
      loaded.run.id,
    )
    await notifyRun(tx, loaded)
  })
}

/**
 * Trong topic, bot trả lời thẳng vào luồng chung. Nếu đã có tin khác chen vào sau câu hỏi thì trích
 * dẫn câu hỏi, để mọi người biết bot đang trả lời ai.
 */
async function quotedTrigger(tx: Tx, { run, message }: LoadedRun): Promise<string | null> {
  if (run.threadId || !message.topicId) return null
  const [topic] = await tx
    .select({ lastSeq: topics.lastSeq })
    .from(topics)
    .where(eq(topics.id, message.topicId))
  return topic && topic.lastSeq > message.seq ? message.id : null
}

const CUT_OFF =
  'Bot bị ngắt giữa chừng, thường là do máy chủ của bot vừa khởi động lại. Hãy thử lại'

/** Không ai bấm dừng mà lượt vẫn bị ngắt thì đó là lỗi, người giao việc cần được báo. */
async function explainStop(tx: Tx, runId: string, outcome: FinalOutcome): Promise<FinalOutcome> {
  if (outcome.status !== 'stopped') return outcome
  const [run] = await tx.select().from(agentRuns).where(eq(agentRuns.id, runId)).for('update')
  return run?.stopRequestedAt ? outcome : { status: 'failed', error: CUT_OFF }
}

/** Kết quả chỉ được ghi một lần, dù hai Worker cùng báo xong. */
export function recordOutcome(db: Db, loaded: LoadedRun, reported: FinalOutcome) {
  return db.transaction(async (tx) => {
    const outcome = await explainStop(tx, loaded.run.id, reported)
    const error = outcome.status === 'failed' ? outcome.error.slice(0, MAX_ERROR) : null
    const [finished] = await tx
      .update(agentRuns)
      .set({ status: outcome.status, error, finishedAt: new Date(), leaseUntil: null })
      .where(and(eq(agentRuns.id, loaded.run.id), notInArray(agentRuns.status, [...FINISHED])))
      .returning({ id: agentRuns.id })
    if (!finished) return

    await tx
      .update(runSteps)
      .set({ status: outcome.status === 'completed' ? 'done' : 'failed' })
      .where(and(eq(runSteps.runId, loaded.run.id), eq(runSteps.status, 'running')))
    const dropped = await tx
      .update(approvals)
      .set({ decidedAt: new Date() })
      .where(
        and(
          eq(approvals.runId, loaded.run.id),
          isNull(approvals.decidedAt),
          // Xin đọc thêm dòng thì chờ được cả sau khi bot đã trả lời.
          outcome.status === 'completed' ? ne(approvals.kind, 'rows') : undefined,
        ),
      )
      .returning({ id: approvals.id })
    if (dropped.length > 0) await notifyLive(tx, { type: 'approvals' })

    const completed = outcome.status === 'completed'
    await reactToEnd(tx, loaded.agent, loaded.run.id, completed)
    if (outcome.status === 'completed') {
      if (outcome.text.trim() || outcome.fileIds.length > 0) {
        const { message } = await appendMessage(tx, {
          conversationId: loaded.run.conversationId,
          sender: { kind: 'agent', id: loaded.agent.id, name: loaded.agent.name },
          text: outcome.text,
          fileIds: outcome.fileIds,
          runId: loaded.run.id,
          threadId: loaded.run.threadId,
          topicId: loaded.message.topicId,
          replyToId: await quotedTrigger(tx, loaded),
          needsReview: loaded.agent.reviewFiles && outcome.fileIds.length > 0,
        })
        if (message.review) await notifyLive(tx, { type: 'approvals' })
        await appendEvent(tx, 'message.created', message, loaded.run.id)
      }
      await appendEvent(tx, 'run.completed', eventBase(loaded), loaded.run.id)
      await resumeIfGranted(tx, loaded.run.id)
    }
    if (error !== null) {
      await appendEvent(tx, 'run.failed', { ...eventBase(loaded), error }, loaded.run.id)
    }
    await notifyRun(tx, loaded)
  })
}
