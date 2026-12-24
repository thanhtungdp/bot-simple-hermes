import type { FastifyInstance, FastifyRequest } from 'fastify'
import { AppError } from '../kernel/errors'
import type { Principal } from '../kernel/principal'
import { authenticateApiKey } from '../modules/api-keys'
import type { Services } from '../platform/services'

declare module 'fastify' {
  interface FastifyRequest {
    principal: Principal | null
  }
}

const bearer = (request: FastifyRequest) =>
  /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1]

/** Chỉ xác định ai đang gọi. Việc từ chối nằm ở `requirePrincipal`, sau bước giới hạn số lần gọi. */
export function registerAuth(app: FastifyInstance, services: Services) {
  app.decorateRequest('principal', null)
  app.addHook('onRequest', async (request) => {
    const token = bearer(request)
    if (token) request.principal = await authenticateApiKey(services, token)
  })
}

export function requirePrincipal(request: FastifyRequest): Principal {
  if (!request.principal)
    throw new AppError('unauthenticated', 'Chưa đăng nhập hoặc khóa đã hết hạn')
  return request.principal
}
