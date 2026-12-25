import { type AgentEndpoint, AgentError, type AgentEvent } from '@simple/agent-core'
import { z } from 'zod'
import { HermesEvent, HermesPrompt, toAgentEvent, toOutcome, toPrompt } from './events'
import { createMediaFilter } from './media'
import { type HermesSocket, openSocket } from './socket'
import { Counted } from './usage'

const RECONNECT_MS = 1_000
const MAX_RECONNECT_MS = 15_000
const MAX_FAILURES = 20

/** Đủ để tìm lại đúng lượt chạy và đọc tiếp từ trước lúc nó bắt đầu, kể cả sau khi Worker khởi động lại. */
export const RunRef = z.object({
  session: z.string(),
  admission: z.string(),
  epoch: z.string(),
  seq: z.number(),
  /** Trống khi lượt này bắt đầu từ bản cũ, hoặc lúc đó không đọc được số đếm. */
  before: Counted.optional(),
})
export type RunRef = z.infer<typeof RunRef>

export const parseRef = (externalId: string) => RunRef.parse(JSON.parse(externalId))

const Attached = z.looseObject({ prompts: z.array(HermesPrompt).catch([]) })
const Replay = z.looseObject({
  events: z.array(z.unknown()),
  latest_seq: z.number(),
  replay_epoch: z.string(),
})
export const Receipt = z.looseObject({
  admission_id: z.string(),
  status: z.string(),
  outcome: z.string().nullish(),
  execution_generation: z.number().nullish(),
  result: z.looseObject({ final_response: z.unknown(), error: z.string().nullish() }).nullish(),
})

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Hermes tắt giữa lượt chạy thì không biết việc đã xong tới đâu, và chặn các tin sau tới khi được xác nhận. */
async function closeLostRun(socket: HermesSocket, ref: RunRef, generation: number) {
  await socket.call(
    'prompt.resolve_unknown',
    {
      session_id: ref.session,
      admission_id: ref.admission,
      execution_generation: generation,
    },
    z.unknown(),
  )
}

async function settledOutcome(socket: HermesSocket, ref: RunRef): Promise<AgentEvent | undefined> {
  const receipt = await socket.call(
    'prompt.receipt',
    { session_id: ref.session, admission_id: ref.admission, include_result: true },
    Receipt,
  )
  if (receipt.status === 'unknown') {
    await closeLostRun(socket, ref, receipt.execution_generation ?? 0)
    const error = 'Hermes khởi động lại khi đang làm việc này. Hãy xem lại kết quả rồi chạy lại'
    return { type: 'finished', outcome: { status: 'failed', error } }
  }
  if (receipt.status !== 'terminal') return undefined
  const { final_response: output, error } = receipt.result ?? {}
  return { type: 'finished', outcome: toOutcome(receipt.outcome, output, error) }
}

/** Một lần nối: đọc phần đã lỡ, lấy lại câu hỏi đang chờ, rồi nghe tiếp tới khi xong. */
async function* attachOnce(
  socket: HermesSocket,
  ref: RunRef,
  signal: AbortSignal,
): AsyncGenerator<AgentEvent> {
  const attached = await socket.call(
    'session.resume',
    { session_id: ref.session, omit_messages: true },
    Attached,
  )
  const replay = await socket.call(
    'session.events.since',
    { session_id: ref.session, last_seen: ref.seq, replay_epoch: ref.epoch },
    Replay,
  )
  const showText = createMediaFilter()
  const read = (raw: unknown): AgentEvent | undefined => {
    const event = HermesEvent.safeParse(raw).data
    if (event?.session_id !== ref.session) return undefined
    if (event.seq !== undefined) {
      if (event.seq <= ref.seq) return undefined
      ref.seq = event.seq
    }
    if (event.admission_id !== ref.admission) return undefined
    const translated = toAgentEvent(event)
    if (translated?.type !== 'text') return translated
    const delta = showText(translated.delta)
    return delta ? { type: 'text', delta } : undefined
  }

  // Sang đợt đánh số mới, ví dụ Hermes vừa khởi động lại, thì mốc cũ không còn nghĩa.
  if (replay.replay_epoch !== ref.epoch) {
    ref.epoch = replay.replay_epoch
    ref.seq = replay.latest_seq
  }
  for (const raw of replay.events) {
    const event = read(raw)
    if (event) yield event
    if (event?.type === 'finished') return
  }
  ref.seq = Math.max(ref.seq, replay.latest_seq)

  const settled = await settledOutcome(socket, ref)
  if (settled) {
    yield settled
    return
  }
  for (const prompt of attached.prompts) yield { type: 'prompt', prompt: toPrompt(prompt) }

  for await (const raw of socket.events(signal)) {
    const event = read(raw)
    if (event) yield event
    if (event?.type === 'finished') return
  }
}

export async function* streamRun(
  endpoint: AgentEndpoint,
  externalId: string,
  signal: AbortSignal,
): AsyncGenerator<AgentEvent> {
  const ref = parseRef(externalId)
  let failures = 0
  while (!signal.aborted) {
    let socket: HermesSocket | undefined
    try {
      socket = await openSocket(endpoint)
      for await (const event of attachOnce(socket, ref, signal)) {
        failures = 0
        yield event
        if (event.type === 'finished') return
      }
    } catch (error) {
      if (signal.aborted) return
      const retry = error instanceof AgentError && ['unreachable', 'busy'].includes(error.code)
      failures += 1
      if (!retry || failures >= MAX_FAILURES) throw error
      await sleep(Math.min(MAX_RECONNECT_MS, RECONNECT_MS * failures))
    } finally {
      socket?.close()
    }
  }
}
