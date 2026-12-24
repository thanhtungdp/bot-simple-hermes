import type { FastifyInstance, FastifyRequest } from 'fastify'
import { execute } from '../../kernel/execute'
import type { Principal } from '../../kernel/principal'
import type { Services } from '../../platform/services'
import { type Auth, CLIENT_IP_HEADER } from './better-auth'
import { createOwnerAccount } from './operations/create-owner-account'
import { join } from './operations/join'
import { requestReset } from './operations/request-reset'
import { resetPassword } from './operations/reset-password'
import { recordSignIn } from './sign-ins'

const SIGN_IN = '/auth/sign-in/email'
/** Danh sách đóng: phần còn lại của Better Auth không mở ra ngoài. */
const EXPOSED = [SIGN_IN, '/auth/sign-out', '/auth/change-password']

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
  for (const path of EXPOSED) {
    app.post(path, async (request, reply) => {
      const response = await auth.handler(
        new Request(new URL(path, services.config.PUBLIC_URL), {
          method: 'POST',
          headers: authHeaders(request),
          body: JSON.stringify(request.body ?? {}),
        }),
      )
      if (path === SIGN_IN) await recordSignIn(services, request, response.status)
      reply.status(response.status)
      for (const [name, value] of response.headers) {
        if (name !== 'set-cookie') reply.header(name, value)
      }
      reply.header('set-cookie', response.headers.getSetCookie())
      return reply.send(await response.text())
    })
  }

  for (const [path, operation] of LINK_ROUTES) {
    app.post(
      path,
      { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
      async (request) =>
        execute(services, operation, request.body, {
          principal: LINK_HOLDER,
          source: 'system',
          traceId: request.id,
          log: request.log as never,
        }),
    )
  }
}
