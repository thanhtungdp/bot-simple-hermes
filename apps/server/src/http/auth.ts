import type { FastifyInstance, FastifyRequest } from 'fastify'
import { AppError } from '../kernel/errors'
import type { Principal } from '../kernel/principal'
import { authenticateApiKey } from '../modules/api-keys'
import { type Auth, authenticateSession, authHeaders } from '../modules/auth'
import type { Services } from '../platform/services'

declare module 'fastify' {
  interface FastifyRequest {
    principal: Principal | null
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

const bearer = (request: FastifyRequest) =>
  /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1]

/** Cookie tự đi kèm mọi yêu cầu, nên phải chắc yêu cầu xuất phát từ chính app. */
export function isSameOrigin(request: FastifyRequest, publicUrl: string): boolean {
  return request.headers.origin === new URL(publicUrl).origin
}

/**
 * Mở app là gửi nhiều yêu cầu cùng lúc với một cookie, nên chúng dùng chung một lần kiểm tra. Kiểm tra
 * xong là bỏ, nên khóa tài khoản hay đổi quyền vẫn có hiệu lực ngay ở yêu cầu sau.
 */
function shared<T>(check: (request: FastifyRequest) => Promise<T>) {
  const running = new Map<string, Promise<T>>()
  return (request: FastifyRequest, key: string): Promise<T> => {
    const current = running.get(key)
    if (current) return current
    const next = check(request).finally(() => running.delete(key))
    running.set(key, next)
    return next
  }
}

export function createAuthenticator(services: Services, auth: Auth) {
  const bySession = shared((request) => authenticateSession(services, auth, authHeaders(request)))
  return async (request: FastifyRequest): Promise<Principal | null> => {
    const token = bearer(request)
    if (token) return authenticateApiKey(services, token)
    const { cookie } = request.headers
    return cookie ? bySession(request, cookie) : null
  }
}

/** Chỉ xác định ai đang gọi. Việc từ chối nằm ở `requirePrincipal`, sau bước giới hạn số lần gọi. */
export function registerAuth(app: FastifyInstance, services: Services, auth: Auth) {
  const authenticate = createAuthenticator(services, auth)
  app.decorateRequest('principal', null)
  app.addHook('onRequest', async (request) => {
    if (request.url.startsWith('/health/')) return
    request.principal = await authenticate(request)
    if (
      request.principal?.kind === 'user' &&
      !SAFE_METHODS.has(request.method) &&
      !isSameOrigin(request, services.config.PUBLIC_URL)
    ) {
      throw new AppError('forbidden', 'Yêu cầu không xuất phát từ app')
    }
  })
}

export function requirePrincipal(request: FastifyRequest): Principal {
  if (!request.principal) {
    throw new AppError('unauthenticated', 'Chưa đăng nhập hoặc khóa đã hết hạn')
  }
  return request.principal
}
