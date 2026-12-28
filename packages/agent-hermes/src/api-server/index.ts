import {
  type AgentAdapter,
  type AgentEndpoint,
  AgentError,
  type AgentEvent,
} from '@simple/agent-core'
import { z } from 'zod'
import { HermesRun, PromptContext, parseEvent, toAgentEvent, toOutcome } from './events'
import { callHermes } from './http'
import { readSse } from './sse'

const RECONNECT_MS = 1_000
const MAX_FAILURES = 20
const NO_FILES = 'Kết nối bằng khóa API không gửi nhận được file. Hãy nối bằng tài khoản dashboard'

const Capabilities = z.looseObject({
  model: z.string().nullish(),
  features: z.record(z.string(), z.unknown()).default({}),
})
const Started = z.looseObject({ run_id: z.string() })

const runPath = (externalId: string) => `/v1/runs/${encodeURIComponent(externalId)}`
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function finishedOutcome(endpoint: AgentEndpoint, externalId: string) {
  const response = await callHermes(endpoint, runPath(externalId))
  const run = HermesRun.parse(await response.json())
  return toOutcome(run.status, run.output, run.error)
}

/**
 * Đứt mạng thì nối lại từ sự kiện cuối đã nhận. Hermes chỉ giữ luồng một lúc sau khi xong việc,
 * nên chỉ khi luồng không còn gì để đọc mới hỏi thẳng trạng thái của lượt chạy.
 */
async function* streamEvents(
  endpoint: AgentEndpoint,
  externalId: string,
  signal: AbortSignal,
): AsyncGenerator<AgentEvent> {
  let lastSeq = -1
  let failures = 0
  while (!signal.aborted) {
    let readable = false
    try {
      const response = await callHermes(endpoint, `${runPath(externalId)}/events`, {
        signal,
        headers: { accept: 'text/event-stream', 'last-event-id': String(lastSeq) },
      })
      if (!response.body) throw new AgentError('unreachable', 'Hermes không trả về luồng sự kiện')
      for await (const data of readSse(response.body)) {
        const raw = parseEvent(data)
        if (!raw) continue
        readable = true
        failures = 0
        lastSeq = raw.seq ?? lastSeq
        const event = toAgentEvent(raw)
        if (event) yield event
        if (event?.type === 'finished') return
      }
    } catch (error) {
      if (signal.aborted) return
      if (error instanceof AgentError && error.code === 'unauthorized') throw error
      // Đứt mạng thì thử lại luồng. Chỉ khi Hermes nói luồng không còn mới hỏi trạng thái.
      if (!(error instanceof AgentError && error.code === 'gone')) {
        failures += 1
        if (failures >= MAX_FAILURES) throw error
        await sleep(RECONNECT_MS)
        continue
      }
    }
    if (readable) continue
    if (signal.aborted) return

    try {
      const outcome = await finishedOutcome(endpoint, externalId)
      if (outcome) {
        yield { type: 'finished', outcome }
        return
      }
    } catch (error) {
      if (error instanceof AgentError && error.code === 'gone') {
        const message = 'Hermes không còn giữ lượt chạy này, có thể máy chủ vừa khởi động lại'
        yield { type: 'finished', outcome: { status: 'failed', error: message } }
        return
      }
      failures += 1
      if (failures >= MAX_FAILURES) throw error
    }
    await sleep(RECONNECT_MS)
  }
}

/** Đường dự phòng: nối bằng khóa vào API server của Hermes, dùng khi không mở được dashboard. */
export const hermesApiAdapter: AgentAdapter = {
  textOnly: true,

  async login(_baseUrl, login) {
    if (login.method !== 'key') throw new AgentError('rejected', 'API server cần khóa để kết nối')
    return login.key
  },

  async check(endpoint) {
    const response = await callHermes(endpoint, '/v1/capabilities')
    const parsed = Capabilities.safeParse(await response.json().catch(() => undefined))
    if (!parsed.success)
      throw new AgentError('rejected', 'Địa chỉ này không phải API server của Hermes')
    const features = Object.entries(parsed.data.features)
      .filter(([, on]) => on === true)
      .map(([name]) => name)
    if (!features.includes('run_submission') || !features.includes('run_events_sse')) {
      throw new AgentError('rejected', 'Phiên bản Hermes này chưa hỗ trợ giao việc theo lượt')
    }
    return { profiles: [{ id: null, name: 'default', model: parsed.data.model ?? null }] }
  },

  async start(endpoint, run) {
    if (run.files.length > 0) throw new AgentError('rejected', NO_FILES)
    const response = await callHermes(endpoint, '/v1/runs', {
      method: 'POST',
      headers: {
        'idempotency-key': run.idempotencyKey,
        'x-hermes-session-key': run.memoryScope,
      },
      body: {
        input: run.input,
        session_id: run.sessionId,
        ...(run.instructions ? { instructions: run.instructions } : {}),
      },
    })
    return { externalId: Started.parse(await response.json()).run_id }
  },

  events: streamEvents,

  async readFile() {
    throw new AgentError('rejected', NO_FILES)
  },

  async stop(endpoint, externalId) {
    await callHermes(endpoint, `${runPath(externalId)}/stop`, { method: 'POST', body: {} })
  },

  async respond(endpoint, externalId, prompt, answer) {
    const { generation } = PromptContext.parse(prompt.context)
    const isQuestion = prompt.kind === 'question'
    await callHermes(endpoint, `${runPath(externalId)}/${isQuestion ? 'clarify' : 'approval'}`, {
      method: 'POST',
      body: {
        request_id: prompt.externalId,
        ...(generation === null ? {} : { execution_generation: generation }),
        [isQuestion ? 'answer' : 'choice']: answer,
      },
    })
  },
}
