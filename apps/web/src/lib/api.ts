import type {
  Agent,
  AgentProfile,
  AgentServer,
  Conversation,
  ErrorCode,
  ErrorResponse,
  Me,
  Message,
  Run,
} from '@simple/contracts'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'unknown',
    message: string,
    readonly traceId?: string,
    readonly issues: { path: string; message: string }[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Không tới được máy chủ. Khác với việc máy chủ từ chối, lỗi này được phép tự thử lại. */
export class NetworkError extends Error {
  override name = 'NetworkError'
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
type List<T> = { items: T[] }

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    })
  } catch {
    throw new NetworkError('network')
  }
  if ([502, 503, 504].includes(response.status)) throw new NetworkError('network')
  const data = await response.json().catch(() => undefined)
  if (response.ok) return data as T
  const error = (data as ErrorResponse | undefined)?.error
  throw new ApiError(
    response.status,
    error?.code ?? 'unknown',
    error?.message ?? '',
    error?.traceId,
    error?.issues,
  )
}

const query = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined)
  return new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()
}

export type ServerLogin =
  { method: 'password'; username: string; password: string } | { method: 'key'; key: string }
export interface NewServer {
  name: string
  baseUrl: string
  login: ServerLogin
  maxConcurrentRuns: number
}
type Connected = { server: AgentServer; profiles: AgentProfile[] }
export type NewAgent = Omit<Agent, 'id' | 'enabled'>

export const api = {
  me: () => request<Me>('GET', '/v1/me'),
  setLocale: (locale: Me['locale']) => request('POST', '/v1/me/locale', { locale }),
  signIn: (email: string, password: string) =>
    request('POST', '/auth/sign-in/email', { email, password }),
  signOut: () => request('POST', '/auth/sign-out', {}),
  setup: (body: { token: string; name: string; email: string; password: string; locale: string }) =>
    request('POST', '/auth/setup', body),

  conversations: () => request<List<Conversation>>('GET', '/v1/conversations'),
  messages: (id: string, range: { afterSeq?: number; beforeSeq?: number; limit: number }) =>
    request<List<Message>>('GET', `/v1/conversations/${id}/messages?${query(range)}`),
  sendMessage: (id: string, body: { text: string; clientId: string }) =>
    request<Message>('POST', `/v1/conversations/${id}/messages`, body),
  markRead: (id: string, seq: number) => request('POST', `/v1/conversations/${id}/read`, { seq }),

  runs: (id: string) => request<List<Run>>('GET', `/v1/conversations/${id}/runs?limit=50`),
  activeRuns: () => request<List<Run>>('GET', '/v1/runs/active'),
  stopRun: (id: string) => request<Run>('POST', `/v1/runs/${id}/stop`, {}),
  retryRun: (id: string) => request<Run>('POST', `/v1/runs/${id}/retry`, {}),
  decide: (id: string, decision: string) =>
    request<Run>('POST', `/v1/approvals/${id}/decide`, { decision }),

  agents: () => request<List<Agent>>('GET', '/v1/agents'),
  createAgent: (body: NewAgent) => request<Agent>('POST', '/v1/agents', body),
  openAgent: (id: string) => request<Conversation>('POST', `/v1/agents/${id}/conversation`, {}),
  servers: () => request<List<AgentServer>>('GET', '/v1/agent-servers'),
  connectServer: (body: NewServer) => request<Connected>('POST', '/v1/agent-servers', body),
  reconnectServer: (id: string, login: ServerLogin) =>
    request<Connected>('POST', `/v1/agent-servers/${id}/reconnect`, { login }),
  profiles: (id: string) => request<List<AgentProfile>>('GET', `/v1/agent-servers/${id}/profiles`),
}

export type Api = typeof api
