import { Readable } from 'node:stream'
import type { ReadableStream } from 'node:stream/web'
import {
  type AgentEndpoint,
  AgentError,
  type AgentLogin,
  type AgentSkill,
  type InputFile,
  type OutputFile,
} from '@simple/agent-core'
import { z } from 'zod'
import { grantFor, isLocal, isMachineOff, machineOff } from './local'

const TIMEOUT_MS = 20_000
const TRANSCRIBE_TIMEOUT_MS = 120_000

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

/** Hết giờ chỉ tính tới lúc Hermes bắt đầu trả lời, nên tải file lớn không bị ngắt giữa chừng. */
async function call(url: string, init: RequestInit, timeoutMs = TIMEOUT_MS): Promise<Response> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), timeoutMs)
  let response: Response
  try {
    response = await fetch(url, { ...init, redirect: 'manual', signal: abort.signal })
  } catch {
    throw new AgentError('unreachable', 'Không kết nối được tới Hermes')
  } finally {
    clearTimeout(timer)
  }
  if (response.status === 429) throw new AgentError('busy', 'Hermes báo thử quá nhiều lần', 60_000)
  if (isMachineOff(response)) throw machineOff()
  if (response.status >= 500) {
    throw new AgentError('unreachable', `Hermes trả về mã ${response.status}`)
  }
  return response
}

export async function readJson<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await response.json().catch(() => undefined))
  if (!response.ok || !parsed.success) {
    throw new AgentError('rejected', 'Địa chỉ này không phải trang dashboard của Hermes')
  }
  return parsed.data
}

const Refusal = z.looseObject({ detail: z.string() })

/** Hermes từ chối thì đưa đúng lý do của nó ra cho người dùng. */
export async function expectOk(response: Response) {
  if (response.ok) return response.body?.cancel()
  const refusal = Refusal.safeParse(await response.json().catch(() => undefined))
  const reason = refusal.success ? refusal.data.detail.slice(0, 300) : `mã ${response.status}`
  throw new AgentError('rejected', `Hermes không nhận: ${reason}`)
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

/** Gọi Hermes bằng phiên đã lưu. Hermes có thể gia hạn phiên trong bất kỳ lời gọi nào. */
export async function callSignedIn(
  endpoint: AgentEndpoint,
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body?: object,
  timeoutMs?: number,
) {
  const cookies = isLocal(endpoint) ? {} : Cookies.parse(JSON.parse(endpoint.credential))
  const headers = {
    ...(isLocal(endpoint)
      ? { 'x-simple-grant': grantFor(path, method, body) }
      : { cookie: cookieHeader(cookies) }),
    ...(body && { 'content-type': 'application/json' }),
  }
  const init = { method, headers, body: body && JSON.stringify(body) }
  const response = await call(`${endpoint.baseUrl}${path}`, init, timeoutMs)
  if ([301, 302, 303, 307, 401].includes(response.status)) {
    throw new AgentError('unauthorized', 'Phiên đăng nhập Hermes đã hết, cần kết nối lại')
  }
  if (!isLocal(endpoint) && response.headers.getSetCookie().length > 0) {
    endpoint.credential = JSON.stringify(mergeCookies(cookies, response))
    await endpoint.saveCredential(endpoint.credential)
  }
  return response
}

/** Vé dùng một lần để mở WebSocket. Nối qua Connector thì nó tự gắn vé thật. */
export async function mintTicket(endpoint: AgentEndpoint): Promise<string> {
  if (isLocal(endpoint)) return 'local'
  const response = await callSignedIn(endpoint, '/api/auth/ws-ticket', 'POST')
  if (response.status === 403) {
    throw new AgentError('unauthorized', 'Tài khoản Hermes này không được phép kết nối')
  }
  return (await readJson(response, Ticket)).ticket
}

const Skills = z.array(
  z.looseObject({
    name: z.string(),
    description: z.string().default(''),
    category: z.string().nullish(),
    enabled: z.boolean(),
  }),
)

export const profileQuery = ({ profile }: AgentEndpoint) =>
  profile ? `?${new URLSearchParams({ profile })}` : ''

export async function listSkills(endpoint: AgentEndpoint): Promise<AgentSkill[]> {
  const response = await callSignedIn(endpoint, `/api/skills${profileQuery(endpoint)}`, 'GET')
  return (await readJson(response, Skills)).map(({ name, description, category, enabled }) => ({
    name,
    description,
    category: category ?? null,
    enabled,
  }))
}

export async function setSkill(endpoint: AgentEndpoint, name: string, enabled: boolean) {
  const path = `/api/skills/toggle${profileQuery(endpoint)}`
  const response = await callSignedIn(endpoint, path, 'PUT', { name, enabled })
  await response.body?.cancel()
  if (!response.ok) {
    throw new AgentError('rejected', `Hermes không cho đổi skill này (mã ${response.status})`)
  }
}

const Transcript = z.looseObject({ transcript: z.string() })

/** Hermes chưa cài dịch vụ nghe thì trả về mã lỗi, khi đó bot nhận file ghi âm như file thường. */
export async function transcribe(endpoint: AgentEndpoint, audio: InputFile): Promise<string> {
  const mime = audio.mime.split(';')[0]
  const data_url = `data:${mime};base64,${(await audio.read()).toString('base64')}`
  const response = await callSignedIn(
    endpoint,
    `/api/audio/transcribe${profileQuery(endpoint)}`,
    'POST',
    { data_url, mime_type: mime },
    TRANSCRIBE_TIMEOUT_MS,
  )
  if (!response.ok) {
    await response.body?.cancel()
    throw new AgentError('rejected', `Hermes không chép lời được (mã ${response.status})`)
  }
  return (await readJson(response, Transcript)).transcript
}

export async function downloadFile(
  endpoint: AgentEndpoint,
  session: string,
  path: string,
): Promise<OutputFile> {
  const query = new URLSearchParams({ path, session_id: session })
  if (endpoint.profile) query.set('profile', endpoint.profile)
  const response = await callSignedIn(endpoint, `/api/fs/download?${query}`, 'GET')
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    // Hermes chạy trong Docker chỉ cho tải file nằm trong thư mục dữ liệu của nó, thường là /opt/data.
    if (response.status === 403) {
      throw new AgentError('rejected', 'file nằm ngoài thư mục Hermes cho phép tải')
    }
    throw new AgentError('rejected', `Hermes báo lỗi ${response.status}`)
  }
  const length = response.headers.get('content-length')
  const encoded = response.headers.has('content-encoding')
  return {
    name: path.split(/[\\/]/).at(-1) || 'file',
    mime: response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream',
    size: length === null || encoded ? undefined : Number(length),
    body: Readable.fromWeb(response.body as ReadableStream),
  }
}
