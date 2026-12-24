import { type AgentEndpoint, AgentError, type AgentLogin } from '@simple/agent-core'
import { z } from 'zod'

const TIMEOUT_MS = 20_000

/** Phiên đăng nhập là các cookie của Hermes. Tên cookie khác nhau tùy bản nên giữ nguyên, không đoán. */
const Cookies = z.record(z.string(), z.object({ value: z.string(), expiresAt: z.number() }))
type Cookies = z.infer<typeof Cookies>

const Providers = z.looseObject({
  providers: z.array(
    z.looseObject({ name: z.string(), supports_password: z.boolean().optional() }),
  ),
})
const Ticket = z.looseObject({ ticket: z.string() })

function mergeCookies(current: Cookies, response: Response): Cookies {
  const next = { ...current }
  for (const line of response.headers.getSetCookie()) {
    const [pair = '', ...attributes] = line.split(';')
    const split = pair.indexOf('=')
    const maxAge = attributes.map((a) => /^\s*max-age=(-?\d+)/i.exec(a)?.[1]).find(Boolean)
    const expiresAt = maxAge ? Date.now() + Number(maxAge) * 1000 : Number.MAX_SAFE_INTEGER
    const name = pair.slice(0, split).trim()
    if (expiresAt <= Date.now()) delete next[name]
    else next[name] = { value: pair.slice(split + 1), expiresAt }
  }
  return next
}

const cookieHeader = (cookies: Cookies) =>
  Object.entries(cookies)
    .filter(([, { expiresAt }]) => expiresAt > Date.now())
    .map(([name, { value }]) => `${name}=${value}`)
    .join('; ')

async function call(url: string, init: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new AgentError('unreachable', 'Không kết nối được tới Hermes')
  }
  if (response.status === 429) throw new AgentError('busy', 'Hermes báo thử quá nhiều lần', 60_000)
  if (response.status >= 500) {
    throw new AgentError('unreachable', `Hermes trả về mã ${response.status}`)
  }
  return response
}

async function readJson<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await response.json().catch(() => undefined))
  if (!response.ok || !parsed.success) {
    throw new AgentError('rejected', 'Địa chỉ này không phải trang dashboard của Hermes')
  }
  return parsed.data
}

export async function signIn(baseUrl: string, login: AgentLogin): Promise<string> {
  if (login.method !== 'password') {
    throw new AgentError('rejected', 'Dashboard cần tên đăng nhập và mật khẩu')
  }
  const { providers } = await readJson(await call(`${baseUrl}/api/auth/providers`, {}), Providers)
  const provider = providers.find((item) => item.supports_password)
  if (!provider) {
    throw new AgentError('rejected', 'Dashboard này chưa bật đăng nhập bằng tên và mật khẩu')
  }
  const { username, password } = login
  const response = await call(`${baseUrl}/auth/password-login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ provider: provider.name, username, password }),
  })
  if (response.status === 401) throw new AgentError('unauthorized', 'Sai tên hoặc mật khẩu Hermes')
  const cookies = mergeCookies({}, response)
  if (!response.ok || Object.keys(cookies).length === 0) {
    throw new AgentError('rejected', `Hermes không cho đăng nhập (mã ${response.status})`)
  }
  return JSON.stringify(cookies)
}

/** Vé dùng một lần để mở WebSocket. Hermes gia hạn phiên ngay trong lời gọi này khi cần. */
export async function mintTicket(endpoint: AgentEndpoint): Promise<string> {
  const cookies = Cookies.parse(JSON.parse(endpoint.credential))
  const response = await call(`${endpoint.baseUrl}/api/auth/ws-ticket`, {
    method: 'POST',
    headers: { cookie: cookieHeader(cookies) },
  })
  if ([301, 302, 303, 307, 401, 403].includes(response.status)) {
    throw new AgentError('unauthorized', 'Phiên đăng nhập Hermes đã hết, cần kết nối lại')
  }
  const { ticket } = await readJson(response, Ticket)
  if (response.headers.getSetCookie().length > 0) {
    endpoint.credential = JSON.stringify(mergeCookies(cookies, response))
    await endpoint.saveCredential(endpoint.credential)
  }
  return ticket
}
