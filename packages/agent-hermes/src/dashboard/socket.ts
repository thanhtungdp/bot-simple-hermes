import { type AgentEndpoint, AgentError } from '@simple/agent-core'
import { z } from 'zod'
import { isMachineOff, machineOff } from './local'
import { mintTicket } from './session'

const CALL_TIMEOUT_MS = 30_000
const PING_MS = 25_000
const METHOD_NOT_FOUND = -32601

const Frame = z.looseObject({
  id: z.union([z.string(), z.number()]).nullish(),
  method: z.string().optional(),
  params: z.unknown().optional(),
  result: z.unknown().optional(),
  error: z
    .looseObject({ message: z.string().default(''), data: z.unknown().optional() })
    .optional(),
})

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

export interface HermesSocket {
  call<T>(method: string, params: object, schema: z.ZodType<T>, timeoutMs?: number): Promise<T>
  /** Sự kiện được giữ lại từ lúc mở kết nối, nên không lỡ gì trước khi bắt đầu đọc. */
  events(signal: AbortSignal): AsyncGenerator<unknown>
  close(): void
}

const closeError = (code: number) => {
  if (isMachineOff(code)) return machineOff()
  return code === 4401 || code === 4403
    ? new AgentError('unauthorized', 'Hermes từ chối phiên đăng nhập này, cần kết nối lại')
    : new AgentError(
        'unreachable',
        code === 4513 ? 'Gateway của Hermes chưa chạy' : 'Mất kết nối tới Hermes',
      )
}

function toCallError(message: string): AgentError {
  if (message === 'not_found') return new AgentError('gone', 'Hermes không còn giữ lượt chạy này')
  if (message === 'profile_mismatch') {
    return new AgentError('rejected', 'Hermes không có hoặc chưa bật profile này')
  }
  if (message === 'runtime_draining') {
    return new AgentError('busy', 'Hermes đang khởi động lại', 5_000)
  }
  return new AgentError('rejected', `Hermes từ chối: ${message.slice(0, 200)}`)
}

export async function openSocket(endpoint: AgentEndpoint): Promise<HermesSocket> {
  const url = new URL(`${endpoint.baseUrl.replace(/^http/, 'ws')}/api/ws`)
  url.searchParams.set('ticket', await mintTicket(endpoint))
  const socket = new WebSocket(url)
  const pending = new Map<string, Pending>()
  const queue: unknown[] = []
  let nextId = 0
  let closed: AgentError | undefined
  let wake = () => {}

  const send = (frame: object) => socket.send(JSON.stringify({ jsonrpc: '2.0', ...frame }))

  const finish = (error: AgentError) => {
    if (closed) return
    closed = error
    clearInterval(ping)
    for (const item of pending.values()) {
      clearTimeout(item.timer)
      item.reject(error)
    }
    pending.clear()
    wake()
    socket.close()
  }

  const receive = (data: string) => {
    let raw: unknown
    try {
      raw = JSON.parse(data)
    } catch {
      return
    }
    const frame = Frame.safeParse(raw).data
    if (!frame) return
    if (frame.method === 'event') {
      queue.push(frame.params)
      wake()
      return
    }
    if (frame.method) {
      // Việc cần màn hình của Hermes Desktop. Từ chối ngay để bot không phải chờ hết giờ.
      if (frame.id != null) {
        send({ id: frame.id, error: { code: METHOD_NOT_FOUND, message: 'not supported' } })
      }
      return
    }
    const item = pending.get(String(frame.id))
    if (!item) return
    pending.delete(String(frame.id))
    clearTimeout(item.timer)
    if (frame.error) item.reject(toCallError(frame.error.message))
    else item.resolve(frame.result)
  }

  const call = async <T>(
    method: string,
    params: object,
    schema: z.ZodType<T>,
    timeoutMs = CALL_TIMEOUT_MS,
  ): Promise<T> => {
    if (closed) throw closed
    const id = `s${++nextId}`
    const result = await new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(
        () => finish(new AgentError('unreachable', 'Hermes không trả lời')),
        timeoutMs,
      )
      pending.set(id, { resolve, reject, timer })
      const profile =
        'session_id' in params && endpoint.profile ? { profile: endpoint.profile } : {}
      send({ id, method, params: { ...params, ...profile } })
    })
    const parsed = schema.safeParse(result)
    if (!parsed.success) {
      throw new AgentError('rejected', `Hermes trả về dữ liệu lạ cho ${method}`)
    }
    return parsed.data
  }

  const ping = setInterval(() => call('ping', {}, z.unknown()).catch(() => {}), PING_MS)
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve()
    socket.onmessage = (event) => receive(String(event.data))
    socket.onerror = () => {}
    socket.onclose = (event) => {
      finish(closeError(event.code))
      reject(closeError(event.code))
    }
  })
  // Hermes chỉ gửi câu hỏi xin phép cho kết nối đã báo là biết trả lời.
  await call('client.capabilities', { server_requests: true }, z.unknown())

  return {
    call,
    async *events(signal) {
      const stop = () => wake()
      signal.addEventListener('abort', stop)
      try {
        for (;;) {
          if (signal.aborted) return
          if (queue.length > 0) yield queue.shift()
          else if (closed) throw closed
          else await new Promise<void>((resolve) => (wake = resolve))
        }
      } finally {
        signal.removeEventListener('abort', stop)
      }
    },
    close: () => finish(new AgentError('unreachable', 'Đã đóng kết nối')),
  }
}
