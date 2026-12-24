import type { FastifyInstance, FastifyRequest } from 'fastify'
import { execute } from '../../kernel/execute'
import type { Principal } from '../../kernel/principal'
import type { Services } from '../../platform/services'
import { type Auth, CLIENT_IP_HEADER } from './better-auth'
import { createOwnerAccount } from './operations/create-owner-account'

/** Danh sách đóng: phần còn lại của Better Auth không mở ra ngoài. */
const EXPOSED = ['/auth/sign-in/email', '/auth/sign-out', '/auth/change-password']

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

const SETUP: Principal = {
  kind: 'system',
  id: '00000000-0000-0000-0000-000000000000',
  userId: null,
  name: 'Thiết lập',
  permissions: new Set(),
}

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
      reply.status(response.status)
      for (const [name, value] of response.headers) {
        if (name !== 'set-cookie') reply.header(name, value)
      }
      reply.header('set-cookie', response.headers.getSetCookie())
      return reply.send(await response.text())
    })
  }

  app.post(
    '/auth/setup',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request) =>
      execute(services, createOwnerAccount, request.body, {
        principal: SETUP,
        source: 'system',
        traceId: request.id,
        log: request.log as never,
      }),
  )
}
