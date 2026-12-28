import { type AgentAdapter, type AgentEndpoint, AgentError } from '@simple/agent-core'
import { agentRuns, approvals, type Db } from '@simple/db'
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { Logger } from '../../../platform/logger'
import type { Services } from '../../../platform/services'
import { adapterFor, endpointOf } from '../adapters'
import { saveUsage } from '../usage.repo'
import { LEASE_MS, type LoadedRun, loadRun } from './queue'
import { notifyRun, recordOutcome, recordPrompt, recordStep } from './recorder'
import { collectFiles, hearVoice, inputFiles } from './run-files'
import { createTextStream } from './text-stream'

const RENEW_MS = 15_000
const BUSY_RETRY_MS = 5_000
const UNREACHABLE_ATTEMPTS = 5

export interface Session {
  adapter: AgentAdapter
  endpoint: AgentEndpoint
  loaded: LoadedRun
  externalId: string
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Lượt gửi lại dùng cùng mã chống trùng, nên mất mạng lúc giao việc không làm bot chạy hai lần. */
async function start(
  services: Services,
  adapter: AgentAdapter,
  endpoint: AgentEndpoint,
  loaded: LoadedRun,
  log: Logger,
) {
  const { run, previous, kind } = loaded
  // Cuộc nhắn riêng nhớ thành một mạch, trừ các luồng trả lời.
  const whole = kind === 'direct' && run.lane === run.conversationId
  const { input, files } = await hearVoice(services, { adapter, endpoint }, loaded, log)
  for (let attempt = 1; ; attempt++) {
    try {
      const { externalId } = await adapter.start(endpoint, {
        idempotencyKey: `simple-${run.id}-${run.attempt}`,
        sessionId: whole ? `simple-${run.conversationId}` : `simple-${run.lane}-${run.agentId}`,
        previous,
        // Trí nhớ riêng của một người không được lộ ra trong kênh nhóm.
        memoryScope:
          kind === 'channel'
            ? `simple:channel:${run.conversationId}`
            : `simple:user:${run.requestedBy}`,
        input,
        files: inputFiles(services, files),
      })
      return externalId
    } catch (error) {
      const retry = error instanceof AgentError && error.code === 'unreachable'
      if (!retry || attempt >= UNREACHABLE_ATTEMPTS) throw error
      await sleep(attempt * 1000)
    }
  }
}

/** Chuyển yêu cầu dừng và các câu trả lời mới tới máy chủ bot. */
async function deliverControls(db: Db, session: Session) {
  const { adapter, endpoint, loaded, externalId } = session
  const runId = loaded.run.id
  const [current] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId))
  if (!current || current.finishedAt) return
  if (current.stopRequestedAt) {
    await adapter.stop(endpoint, externalId)
    return
  }
  const answers = await db
    .select()
    .from(approvals)
    .where(
      and(eq(approvals.runId, runId), isNotNull(approvals.decision), isNull(approvals.deliveredAt)),
    )
  for (const { kind, ...answer } of answers) {
    // Yêu cầu do Simple tạo ra, máy chủ bot không biết tới nó.
    if (kind === 'rows') continue
    await adapter.respond(endpoint, externalId, { ...answer, kind }, answer.decision ?? '')
    await db.update(approvals).set({ deliveredAt: new Date() }).where(eq(approvals.id, answer.id))
    await db
      .update(agentRuns)
      .set({ status: 'running' })
      .where(and(eq(agentRuns.id, runId), eq(agentRuns.status, 'waiting')))
    await notifyRun(db, loaded)
  }
}

/** Thống kê chỉ là phần thêm: không đọc được thì ghi log, câu trả lời vẫn tới người dùng. */
async function recordUsage(
  db: Db,
  { adapter, endpoint, loaded, externalId }: Session,
  log: Logger,
) {
  try {
    const usage = await adapter.usage?.(endpoint, externalId)
    if (usage) await saveUsage(db, loaded.run.id, usage)
  } catch (error) {
    log.warn({ err: error }, 'Không ghi được số token của lượt này')
  }
}

async function follow(services: Services, session: Session, signal: AbortSignal, log: Logger) {
  const { db } = services
  const { adapter, endpoint, loaded, externalId } = session
  const text = createTextStream(db, loaded.run, (error) =>
    log.warn({ err: error }, 'Đẩy chữ của bot lỗi'),
  )
  for await (const event of adapter.events(endpoint, externalId, signal)) {
    if (event.type === 'text') text.push(event.delta)
    if (event.type === 'step') await recordStep(db, loaded, event)
    if (event.type === 'prompt') await recordPrompt(db, loaded, event.prompt)
    if (event.type === 'finished') {
      await text.flush()
      const counting = recordUsage(db, session, log)
      await recordOutcome(db, loaded, await collectFiles(services, session, event.outcome, log))
      await counting
    }
  }
}

async function handleFailure(db: Db, loaded: LoadedRun, error: unknown, log: Logger) {
  const code = error instanceof AgentError ? error.code : undefined
  // Máy tắt giữa chừng thì lượt này chờ. Hermes vẫn còn chạy thì nối lại là đọc tiếp được.
  if (code === 'offline' || (code === 'busy' && !loaded.run.externalId)) {
    const wait = (error as AgentError).retryAfterMs ?? BUSY_RETRY_MS
    const leaseUntil = new Date(Date.now() + wait)
    await db
      .update(agentRuns)
      .set({ status: 'queued', leaseUntil })
      .where(eq(agentRuns.id, loaded.run.id))
    await notifyRun(db, loaded)
    return
  }
  log.error({ err: error }, 'Lượt chạy của bot lỗi')
  const message = error instanceof AgentError ? error.message : 'Simple gặp lỗi khi chạy lượt này'
  await recordOutcome(db, loaded, { status: 'failed', error: message })
}

export interface RunHandle {
  done: Promise<void>
  /** Gọi khi có yêu cầu dừng hoặc câu trả lời mới. */
  poke: () => void
  /** Thả lượt chạy ra cho Worker khác nhận, không dừng bot. */
  release: () => Promise<void>
}

export function executeRun(services: Services, runId: string, parentLog: Logger): RunHandle {
  const { db } = services
  const log = parentLog.child({ runId })
  const abort = new AbortController()
  let session: Session | undefined

  const poke = () => {
    if (!session) return
    deliverControls(db, session).catch((error) =>
      log.warn({ err: error }, 'Chưa chuyển được yêu cầu tới bot, sẽ thử lại'),
    )
  }

  const main = async () => {
    const loaded = await loadRun(services, runId)
    const renew = setInterval(() => {
      db.update(agentRuns)
        .set({ leaseUntil: new Date(Date.now() + LEASE_MS) })
        .where(eq(agentRuns.id, runId))
        .catch((error) => log.warn({ err: error }, 'Chưa gia hạn được lượt chạy'))
      poke()
    }, RENEW_MS)
    try {
      await notifyRun(db, loaded)
      const adapter = adapterFor(loaded.server.kind)
      const endpoint = endpointOf(loaded.server, loaded.agent.profile, services)
      const externalId =
        loaded.run.externalId ?? (await start(services, adapter, endpoint, loaded, log))
      await db.update(agentRuns).set({ externalId }).where(eq(agentRuns.id, runId))
      loaded.run.externalId = externalId
      session = { adapter, endpoint, loaded, externalId }
      poke()
      await follow(services, session, abort.signal, log)
    } catch (error) {
      if (!abort.signal.aborted) await handleFailure(db, loaded, error, log)
    } finally {
      clearInterval(renew)
    }
  }

  const done = main().catch((error) =>
    log.error({ err: error }, 'Không ghi được kết quả lượt chạy'),
  )
  return {
    done,
    poke,
    release: async () => {
      abort.abort()
      await done
      await db
        .update(agentRuns)
        .set({ leaseUntil: sql`now()` })
        .where(and(eq(agentRuns.id, runId), isNull(agentRuns.finishedAt)))
    },
  }
}
