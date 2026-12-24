import { type AgentEndpoint, AgentError } from '@simple/agent-core'

const TIMEOUT_MS = 20_000

const errorMessage = async (response: Response): Promise<string> => {
  const text = await response.text().catch(() => '')
  try {
    const body = JSON.parse(text) as { error?: { message?: string } | string }
    const message = typeof body.error === 'string' ? body.error : body.error?.message
    if (message) return message.slice(0, 300)
  } catch {
    // Không phải JSON thì chỉ báo mã trạng thái.
  }
  return `Hermes trả về mã ${response.status}`
}

async function toError(response: Response): Promise<AgentError> {
  const message = await errorMessage(response)
  const retryAfter = Number(response.headers.get('retry-after')) * 1000 || undefined
  if (response.status === 401 || response.status === 403) {
    return new AgentError('unauthorized', 'Hermes từ chối khóa API này')
  }
  if (response.status === 404) return new AgentError('gone', message)
  if (response.status === 429 || response.status === 503) {
    return new AgentError('busy', message, retryAfter)
  }
  if (response.status >= 500) return new AgentError('unreachable', message)
  return new AgentError('rejected', message)
}

function urlFor({ baseUrl, profile }: AgentEndpoint, path: string): string {
  const prefix = profile ? `/p/${encodeURIComponent(profile)}` : ''
  return `${baseUrl.replace(/\/+$/, '')}${prefix}${path}`
}

export async function callHermes(
  endpoint: AgentEndpoint,
  path: string,
  options: {
    method?: 'GET' | 'POST'
    body?: unknown
    headers?: Record<string, string>
    /** Luồng dài tự quản lý việc dừng nên không đặt thời gian chờ chung. */
    signal?: AbortSignal
  } = {},
): Promise<Response> {
  let response: Response
  try {
    response = await fetch(urlFor(endpoint, path), {
      method: options.method ?? 'GET',
      redirect: 'error',
      headers: {
        authorization: `Bearer ${endpoint.credential}`,
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new AgentError('unreachable', 'Không kết nối được tới máy chủ Hermes')
  }
  if (!response.ok) throw await toError(response)
  return response
}
