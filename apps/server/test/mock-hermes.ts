import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

type Event = Record<string, unknown> & { event: string }

interface MockRun {
  id: string
  input: string
  sessionId: string
  status: string
  output?: string
  events: Event[]
  wake: Set<() => void>
  answers: Record<string, unknown>[]
}

export const MOCK_KEY = 'khoa-hermes-thu'

/**
 * Hermes giả lập, theo đúng định dạng API server của Hermes 1.0: mỗi sự kiện có `seq`,
 * phát lại theo Last-Event-ID, và Idempotency-Key trả về lượt cũ.
 */
export async function startMockHermes() {
  const runs = new Map<string, MockRun>()
  const byKey = new Map<string, string>()
  const state = { busy: false, dropStreams: 0 }

  const emit = (run: MockRun, event: Event) => {
    run.events.push(event)
    for (const wake of run.wake) wake()
  }
  const finish = (run: MockRun, status: string, fields: Record<string, unknown> = {}) => {
    run.status = status
    if (typeof fields.output === 'string') run.output = fields.output
    emit(run, { event: `run.${status}`, ...fields })
  }

  const readBody = async (request: IncomingMessage) => {
    let text = ''
    for await (const chunk of request) text += chunk
    return text ? JSON.parse(text) : {}
  }
  const json = (response: ServerResponse, status: number, body: unknown) =>
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))

  const stream = async (request: IncomingMessage, response: ServerResponse, run: MockRun) => {
    response.writeHead(200, { 'content-type': 'text/event-stream' }).write(': open\n\n')
    let next = Number(request.headers['last-event-id'] ?? -1) + 1
    while (!response.destroyed) {
      for (; next < run.events.length; next++) {
        const event = run.events[next]
        response.write(`id: ${next}\ndata: ${JSON.stringify({ ...event, seq: next })}\n\n`)
        if (state.dropStreams > 0) {
          state.dropStreams -= 1
          response.destroy()
          return
        }
        if (event && /^run\.(completed|failed|cancelled)$/.test(event.event)) {
          response.end(': stream closed\n\n')
          return
        }
      }
      await new Promise<void>((resolve) => {
        const wake = () => {
          run.wake.delete(wake)
          resolve()
        }
        run.wake.add(wake)
        response.once('close', wake)
      })
    }
  }

  const server = createServer(async (request, response) => {
    if (request.headers.authorization !== `Bearer ${MOCK_KEY}`) {
      return json(response, 401, { error: { message: 'Invalid API key' } })
    }
    const path = (request.url ?? '').replace(/^\/p\/[\w-]+/, '')
    if (path === '/v1/capabilities') {
      return json(response, 200, {
        object: 'hermes.api_server.capabilities',
        model: 'hermes-agent',
        features: { run_submission: true, run_events_sse: true, run_stop: true },
      })
    }
    if (path === '/v1/runs' && request.method === 'POST') {
      const body = await readBody(request)
      if (state.busy) return json(response, 429, { error: { message: 'Too many concurrent runs' } })
      const key = String(request.headers['idempotency-key'])
      const id = byKey.get(key) ?? `run_${byKey.size + 1}`
      if (!byKey.has(key)) {
        byKey.set(key, id)
        runs.set(id, {
          id,
          input: body.input,
          sessionId: body.session_id,
          status: 'running',
          events: [],
          wake: new Set(),
          answers: [],
        })
      }
      return json(response, 202, { run_id: id, status: 'started', replayed: false })
    }
    const [, id = '', action] = /^\/v1\/runs\/([\w-]+)(?:\/(\w+))?$/.exec(path) ?? []
    const run = runs.get(id)
    if (!run) return json(response, 404, { error: { message: 'Run not found' } })
    if (!action) {
      return json(response, 200, { run_id: id, status: run.status, output: run.output })
    }
    if (action === 'events') return stream(request, response, run)
    const body = await readBody(request)
    if (action === 'stop') {
      json(response, 200, { status: 'stopping' })
      return finish(run, 'cancelled')
    }
    run.answers.push({ action, ...body })
    emit(run, { event: `${action}.responded` })
    return json(response, 200, { resolved: 1 })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

  const waitForRun = async (index: number) => {
    for (let i = 0; i < 200; i++) {
      const run = [...runs.values()][index]
      if (run) return run
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    throw new Error(`Hermes giả lập chưa nhận được lượt ${index}`)
  }

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    state,
    runs,
    emit,
    finish,
    waitForRun,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

export type MockHermes = Awaited<ReturnType<typeof startMockHermes>>
