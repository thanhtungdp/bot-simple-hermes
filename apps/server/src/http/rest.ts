import type { FastifyInstance, FastifyRequest } from 'fastify'
import { AppError } from '../kernel/errors'
import { execute } from '../kernel/execute'
import type { Registry } from '../kernel/registry'
import type { Services } from '../platform/services'
import { requirePrincipal } from './auth'

const asObject = (value: unknown) => {
  if (value === undefined || value === null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError('bad_request', 'Nội dung gửi lên phải là một đối tượng JSON')
  }
  return value
}

function idempotencyKey(request: FastifyRequest): string | undefined {
  const key = request.headers['idempotency-key']
  if (key === undefined) return undefined
  if (typeof key !== 'string' || !/^[\x21-\x7e]{1,200}$/.test(key)) {
    throw new AppError('bad_request', 'Idempotency-Key không hợp lệ')
  }
  return key
}

export function registerRest(app: FastifyInstance, services: Services, registry: Registry) {
  for (const op of registry.http) {
    if (!op.http) continue
    const { method, path } = op.http
    app.route({
      method,
      url: path,
      handler: async (request) => {
        const principal = requirePrincipal(request)
        const payload = method === 'GET' ? request.query : request.body
        // Tham số trên đường dẫn đứng sau để thân yêu cầu không đè được.
        const input = { ...asObject(payload), ...asObject(request.params) }
        return execute(services, op, input, {
          principal,
          source: principal.kind === 'apiKey' ? 'api' : 'app',
          traceId: request.id,
          log: request.log as never,
          idempotencyKey: idempotencyKey(request),
        })
      },
    })
  }
}
