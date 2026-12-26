import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { WebSocketServer } from 'ws'
import { mockDisplay } from './mock-display'

type Params = Record<string, unknown>
type Socket = { send: (data: string) => void; close: () => void; terminate: () => void }

export const MOCK_LOGIN = { method: 'password', username: 'admin', password: 'mat-khau' } as const

/** Dashboard giả lập một phiên chat, theo đúng định dạng đã đo được trên Hermes 1.1.0. */
export async function startMockDashboard() {
  const state = {
    epoch: 'dot-1',
    renewSession: false,
    prompts: [] as Params[],
    /** `null` khi Hermes chưa cài dịch vụ nghe. */
    transcript: 'làm báo giá cho chị Lan' as string | null,
    /** Có tài khoản gọi liền mạch hay không. */
    live: false,
    voice: 'en-US-AriaNeural',
    /** Như Hermes vừa cài: tự chép lời bằng mô hình nhỏ và chờ nghe tiếng Anh. */
    stt: { enabled: true, language: 'en', local: { model: 'base' } } as Params,
    /** Trạng thái phần mềm chép lời trên máy Hermes. */
    whisper: 'ready',
    released: [] as string[],
    /** Lượt đã xong thì Hermes không nhận lời chen vào nữa. */
    steer: 'queued',
    skills: [
      { name: 'excel', description: 'Đọc bảng tính', category: 'office', enabled: true },
      { name: 'web', description: 'Tìm trên mạng', category: null, enabled: false },
    ],
    profiles: [
      { name: 'default', is_default: true, model: 'm1' },
      { name: 'bao-gia', is_default: false, display_name: 'Báo giá' },
    ] as Params[],
    souls: { default: 'Bạn là trợ lý.' } as Record<string, string>,
    /** Câu trả lời của mô hình khi hỏi nhanh. Trống thì nhắc lại câu hỏi. */
    answer: null as string | null,
    model: { provider: 'nha-a', model: 'm1' } as Params,
    mcp: [] as { name: string; url: string; auth: string; token: string }[],
    mcpTest: { ok: true, tools: [{ name: 'records_query' }] } as Params,
    /** Số đếm cộng dồn của phiên. `null` khi Hermes chưa lưu phiên. */
    counted: null as Params | null,
    receipt: { status: 'started', outcome: null as string | null, result: undefined as unknown },
  }
  const calls: { method: string; params: Params }[] = []
  const submissions = new Map<string, string>()
  const events: Params[] = []
  const sockets = new Set<Socket>()
  const tickets = new Set<string>()
  const broadcast = (params: Params) => {
    const frame = JSON.stringify({ jsonrpc: '2.0', method: 'event', params })
    for (const socket of sockets) socket.send(frame)
  }
  const display = mockDisplay((type, payload) => broadcast({ type, payload }))

  const http = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    const json = (status: number, data: unknown, cookies: string[] = []) =>
      response
        .writeHead(status, { 'content-type': 'application/json', 'set-cookie': cookies })
        .end(JSON.stringify(data))
    if (request.url === '/api/auth/providers') {
      return json(200, { providers: [{ name: 'basic', supports_password: true }] })
    }
    if (request.url === '/auth/password-login') {
      if (JSON.parse(body).password !== MOCK_LOGIN.password) return json(401, {})
      return json(200, { ok: true }, ['at=1; Max-Age=60; HttpOnly', 'rt=1; Max-Age=600'])
    }
    if (request.url === '/api/auth/ws-ticket') {
      if (!request.headers.cookie?.includes('rt=')) return json(401, {})
      const ticket = `ve-${tickets.size}`
      tickets.add(ticket)
      return json(200, { ticket }, state.renewSession ? ['rt=2; Max-Age=600'] : [])
    }
    const url = new URL(request.url ?? '', 'http://x')
    if (url.pathname === '/api/fs/download' && url.searchParams.get('session_id') === 'p1') {
      if (url.searchParams.get('path') !== '/tmp/bao gia.csv') return json(404, {})
      return response.writeHead(200, { 'content-type': 'text/csv; charset=utf-8' }).end('Mẫu,Giá')
    }
    if (url.pathname === '/api/audio/transcribe') {
      const { data_url } = JSON.parse(body)
      return state.transcript === null
        ? json(400, {})
        : json(200, { ok: true, transcript: data_url && state.transcript })
    }
    if (url.pathname === '/api/audio/speak') {
      const spoken = Buffer.from(`tiếng: ${JSON.parse(body).text}`).toString('base64')
      return json(200, { data_url: `data:audio/mpeg;base64,${spoken}`, mime_type: 'audio/mpeg' })
    }
    if (url.pathname === '/api/audio/voice-live/status') {
      return json(200, { selected: 'auto', engines: { 'gpt-live': { available: state.live } } })
    }
    if (url.pathname === '/api/audio/voice-live/session') {
      if (!state.live) return json(503, {})
      const { sdp, history } = JSON.parse(body)
      return json(200, {
        transport: { type: 'webrtc', sdp: `answer:${history.length}:${sdp}` },
        protocol: 'frameless_bidi',
        release_id: 'phien-1',
      })
    }
    if (url.pathname === '/api/audio/voice-live/release') {
      state.released.push(JSON.parse(body).release_id)
      return json(200, { ok: true })
    }
    if (url.pathname === '/api/config') {
      const { stt, tts, bot_desktop } = request.method === 'PUT' ? JSON.parse(body).config : {}
      if (stt) {
        const local = { ...(state.stt.local as Params), ...stt.local }
        state.stt = { ...state.stt, ...stt, local }
      }
      if (tts) state.voice = tts.edge.voice
      if (bot_desktop) display.state.autoStart = bot_desktop.auto_start
      return json(200, {
        stt: state.stt,
        tts: { provider: 'edge', edge: { voice: state.voice } },
        bot_desktop: { auto_start: display.state.autoStart },
      })
    }
    if (url.pathname === '/api/tools/toolsets/stt/config') {
      const active = state.stt.provider ?? 'local'
      return json(200, {
        providers: [
          { name: 'Local Whisper', stt_provider: 'local', status: state.whisper },
          { name: 'Groq', stt_provider: 'groq', status: 'needs_keys' },
        ].map((row) => ({ ...row, is_active: row.stt_provider === active })),
      })
    }
    if (url.pathname === '/api/tools/toolsets/tts/config') {
      const edge = { name: 'Edge', tts_provider: 'edge', is_active: true, status: 'ready' }
      return json(200, { providers: [edge] })
    }
    if (url.pathname === '/api/tools/toolsets/stt/post-setup') {
      state.whisper = 'ready'
      return json(200, { ok: true })
    }
    if (url.pathname === '/api/profiles') {
      if (request.method === 'GET') return json(200, { profiles: state.profiles })
      const { name, clone_from, soul } = JSON.parse(body)
      if (state.profiles.some((profile) => profile.name === name)) {
        return json(400, { detail: `Profile '${name}' already exists` })
      }
      state.profiles.push({ name, is_default: false, model: 'm1' })
      state.souls[name] = soul ?? state.souls[clone_from] ?? ''
      return json(200, { ok: true, name })
    }
    const soulOf = /^\/api\/profiles\/([\w-]+)\/soul$/.exec(url.pathname)?.[1]
    if (soulOf) {
      if (request.method === 'PUT') state.souls[soulOf] = JSON.parse(body).content
      return json(200, { content: state.souls[soulOf] ?? '', exists: true })
    }
    if (url.pathname === '/api/model/options') {
      const row = (slug: string, models: string[]) => ({
        slug,
        name: slug.toUpperCase(),
        models,
        api_url: '',
      })
      const providers = [row('nha-a', ['m1', 'm2']), row('nha-b', ['dat-tien']), row('trong', [])]
      if (state.model.provider === 'custom') {
        providers.unshift({ ...row('custom', ['c1', 'c2']), api_url: 'http://rieng/v1' })
      }
      return json(200, { ...state.model, providers })
    }
    if (url.pathname === '/api/model/set') {
      const { provider, model, confirm_expensive_model, base_url } = JSON.parse(body)
      if (model === 'sai' || (provider === 'custom' && !base_url))
        return json(400, { detail: 'unknown model' })
      if (model === 'dat-tien' && !confirm_expensive_model) {
        return json(200, { ok: false, confirm_required: true, confirm_message: 'Giá cao' })
      }
      state.model = { provider, model }
      return json(200, { ok: true })
    }
    if (url.pathname === '/api/sessions/p1') {
      return state.counted ? json(200, state.counted) : json(404, {})
    }
    if (url.pathname === '/api/mcp/servers') {
      if (request.method === 'GET') return json(200, { servers: state.mcp })
      const { name, url: target, auth, bearer_token } = JSON.parse(body)
      if (state.mcp.some((item) => item.name === name)) return json(409, { detail: 'exists' })
      state.mcp.push({ name, url: target, auth, token: bearer_token })
      return json(200, { name })
    }
    const mcp = /^\/api\/mcp\/servers\/([^/]+)(\/test)?$/.exec(url.pathname)
    if (mcp?.[2]) return json(200, state.mcpTest)
    if (mcp && request.method === 'DELETE') {
      state.mcp = state.mcp.filter(({ name }) => name !== mcp[1])
      return json(200, { ok: true })
    }
    if (url.pathname === '/api/skills') return json(200, state.skills)
    if (url.pathname === '/api/skills/toggle' && request.method === 'PUT') {
      const { name, enabled } = JSON.parse(body)
      state.skills = state.skills.map((item) => (item.name === name ? { ...item, enabled } : item))
      return json(200, { ok: true })
    }
    json(404, {})
  })

  const answer = (method: string, params: Params): unknown => {
    switch (method) {
      case 'profiles.list':
        return { profiles: state.profiles }
      case 'reload.mcp':
        return { status: 'reloaded' }
      case 'session.create':
        return { session_id: 'p1', replay_epoch: state.epoch, last_sequence: events.length }
      case 'prompt.submit': {
        const key = String(params.submission_id)
        if (!submissions.has(key)) submissions.set(key, `a${submissions.size + 1}`)
        return { admission_id: submissions.get(key), status: 'queued' }
      }
      case 'session.resume':
        if (params.session_id !== 'p1') return undefined
        return {
          session_id: 'p1',
          replay_epoch: state.epoch,
          last_sequence: events.length,
          prompts: state.prompts,
        }
      case 'session.events.since': {
        const known = params.replay_epoch === state.epoch
        return {
          events: known ? events.filter((e) => Number(e.seq) > Number(params.last_seen)) : [],
          latest_seq: events.length,
          replay_epoch: state.epoch,
        }
      }
      case 'file.attach':
        return { ref_text: `@file:attachments/${params.name}` }
      case 'prompt.receipt':
        return { admission_id: params.admission_id, execution_generation: 7, ...state.receipt }
      case 'session.steer':
        return { status: state.steer }
      case 'llm.oneshot':
        return { text: state.answer ?? `[${params.input}]` }
      default:
        return method.startsWith('display.') ? display.answer(method, params) : {}
    }
  }

  const server = new WebSocketServer({ server: http })
  server.on('connection', (socket, request) => {
    const { pathname, searchParams } = new URL(request.url ?? '', 'http://x')
    if (pathname === '/api/display/ws') {
      return display.connect(socket, searchParams.get('display_ticket') ?? '')
    }
    const ticket = searchParams.get('ticket') ?? ''
    if (!tickets.delete(ticket)) return socket.close(4401)
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('message', (data) => {
      const { id, method, params } = JSON.parse(String(data))
      if (!method) return
      calls.push({ method, params })
      const result = answer(method, params)
      const reply = result === undefined ? { error: { message: 'not_found' } } : { result }
      socket.send(JSON.stringify({ jsonrpc: '2.0', id, ...reply }))
    })
  })

  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${(http.address() as AddressInfo).port}`,
    state,
    display: display.state,
    calls,
    submissions,
    emit(type: string, payload: Params, admission_id = 'a1') {
      const event = { type, payload, admission_id, session_id: 'p1', seq: events.length + 1 }
      events.push(event)
      broadcast(event)
    },
    dropSockets() {
      for (const socket of sockets) socket.terminate()
    },
    async called(method: string) {
      for (let i = 0; i < 300; i++) {
        const found = calls.find((call) => call.method === method)
        if (found) return found.params
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
      throw new Error(`Chưa thấy lời gọi ${method}`)
    },
    close() {
      for (const socket of sockets) socket.terminate()
      server.close()
      http.close()
    },
  }
}

export type MockDashboard = Awaited<ReturnType<typeof startMockDashboard>>
