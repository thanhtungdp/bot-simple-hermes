import { SignInProvider } from '@simple/contracts'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { AppError } from '../../kernel/errors'
import { execute } from '../../kernel/execute'
import type { Principal } from '../../kernel/principal'
import type { Services } from '../../platform/services'
import { canSendMail } from '../mail'
import { type Auth, CLIENT_IP_HEADER } from './better-auth'
import { createEmailQuota } from './email-quota'
import { createOwnerAccount } from './operations/create-owner-account'
import { join } from './operations/join'
import { requestReset } from './operations/request-reset'
import { resetPassword } from './operations/reset-password'
import { enabledProviders } from './providers'
import { recordFailure } from './sign-ins'

/** Danh sách đóng: phần còn lại của Better Auth không mở ra ngoài. */
const SIGN_IN = '/auth/sign-in/email'
const SIGN_IN_CODE = '/auth/sign-in/email-otp'
const EXPOSED = ['/auth/sign-out', '/auth/change-password']

const Email = z.object({ email: z.email().max(200).toLowerCase() })
const Code = Email.extend({ otp: z.string().trim().max(12) })
/** Chỉ quay về một trang trong app, không nhận địa chỉ khác. */
const Social = z.object({
  provider: SignInProvider,
  next: z
    .string()
    .max(500)
    .regex(/^\/(?![/\\])/)
    .default('/'),
})

function read<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new AppError('bad_request', 'Dữ liệu gửi lên không hợp lệ')
  return parsed.data
}

/** Địa chỉ thật do Fastify xác định, ghi đè giá trị mà máy khách tự gửi. */
export function authHeaders(request: FastifyRequest): Headers {
  const headers = new Headers()
  for (const [name, value] of Object.entries(request.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
  }
  headers.delete('content-length')
  headers.set(CLIENT_IP_HEADER, request.ip)
  return headers
}

/** Người chưa đăng nhập, cầm một link dùng một lần. */
const LINK_HOLDER: Principal = {
  kind: 'system',
  id: '00000000-0000-0000-0000-000000000000',
  userId: null,
  name: 'Người mở link',
  permissions: new Set(),
}

const LINK_ROUTES = [
  ['/auth/setup', createOwnerAccount],
  ['/auth/join', join],
  ['/auth/reset', resetPassword],
  ['/auth/forgot', requestReset],
] as const

export function registerAuthRoutes(app: FastifyInstance, services: Services, auth: Auth) {
  const allowMail = createEmailQuota()

  /** Chuyển sang Better Auth. `body` đã được chọn lọc, không phải nguyên văn máy khách gửi. */
  const forward = async (
    request: FastifyRequest,
    reply: FastifyReply,
    path: string,
    body?: unknown,
  ) => {
    const response = await auth.handler(
      new Request(new URL(path, services.config.PUBLIC_URL), {
        method: request.method,
        headers: authHeaders(request),
        body: request.method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      }),
    )
    reply.status(response.status)
    for (const [name, value] of response.headers) {
      if (name !== 'set-cookie') reply.header(name, value)
    }
    reply.header('set-cookie', response.headers.getSetCookie())
    return { status: response.status, text: await response.text() }
  }

  const takeMail = (email: string) => {
    if (!allowMail(email)) {
      throw new AppError('rate_limited', 'Email này vừa nhận nhiều thư, hãy thử lại sau 15 phút')
    }
  }

  for (const path of EXPOSED) {
    app.post(path, async (request, reply) =>
      reply.send((await forward(request, reply, path, request.body)).text),
    )
  }

  app.post(SIGN_IN, async (request, reply) => {
    const { status, text } = await forward(request, reply, SIGN_IN, request.body)
    if (status === 401) await recordFailure(services, request, 'password')
    return reply.send(text)
  })

  app.post('/auth/code', async (request, reply) => {
    const { email } = read(Email, request.body)
    if (!(await canSendMail(services.db))) {
      throw new AppError('bad_request', 'Máy chủ chưa cài gửi email')
    }
    takeMail(email)
    const body = { email, type: 'sign-in' }
    return reply.send(
      (await forward(request, reply, '/auth/email-otp/send-verification-otp', body)).text,
    )
  })

  app.post(SIGN_IN_CODE, async (request, reply) => {
    const { status, text } = await forward(request, reply, SIGN_IN_CODE, read(Code, request.body))
    if (status === 400) await recordFailure(services, request, 'code')
    return reply.send(text)
  })

  app.post('/auth/sign-in/social', async (request, reply) => {
    const { provider, next } = read(Social, request.body)
    const at = (path: string) => new URL(path, services.config.PUBLIC_URL).href
    const body = { provider, callbackURL: at(next), errorCallbackURL: at('/login') }
    return reply.send((await forward(request, reply, '/auth/sign-in/social', body)).text)
  })

  /** Google hoặc Microsoft đưa người dùng quay lại đây. */
  for (const provider of enabledProviders(services.config)) {
    const path = `/auth/callback/${provider}`
    app.get(path, async (request, reply) => {
      const { search } = new URL(request.url, services.config.PUBLIC_URL)
      return reply.send((await forward(request, reply, path + search)).text)
    })
  }

  for (const [path, operation] of LINK_ROUTES) {
    app.post(
      path,
      { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
      async (request) => {
        if (operation === requestReset) takeMail(read(Email, request.body).email)
        return execute(services, operation, request.body, {
          principal: LINK_HOLDER,
          source: 'system',
          traceId: request.id,
          log: request.log as never,
        })
      },
    )
  }
}
