import type { FastifyInstance, FastifyRequest } from 'fastify'
import { execute } from '../../kernel/execute'
import type { AnyOperation } from '../../kernel/operation'
import type { Services } from '../../platform/services'
import { getOpenForm } from './forms.repo'
import { showForm, submitForm } from './operations/answer'

/** Mỗi địa chỉ mạng gửi được chừng này lần một phút, đủ cho một quầy điền liên tục. */
export const SUBMITS_PER_MINUTE = 10

/**
 * Lối vào duy nhất cho người không có tài khoản. Bên gọi luôn là chính biểu mẫu, kể cả khi trình
 * duyệt đang đăng nhập, nên không bao giờ dùng quyền của ai.
 */
export function registerForms(app: FastifyInstance, services: Services) {
  type Call = FastifyRequest<{ Params: { token: string } }>
  const run = async (request: Call, operation: AnyOperation, input: unknown) => {
    const form = await getOpenForm(services.db, { token: request.params.token })
    const key = request.headers['idempotency-key']
    return execute(services, operation, input, {
      principal: {
        kind: 'form',
        id: form.id,
        userId: null,
        name: form.config.title,
        permissions: new Set(['data.write'] as const),
      },
      source: 'hook',
      traceId: request.id,
      log: request.log as never,
      idempotencyKey: typeof key === 'string' ? key.slice(0, 200) : undefined,
    })
  }
  const path = '/hooks/form/:token'
  app.get(path, (request: Call) => run(request, showForm, {}))
  const rateLimit = {
    max: SUBMITS_PER_MINUTE,
    timeWindow: '1 minute',
    keyGenerator: (request: FastifyRequest) => `form:${request.ip}`,
  }
  app.post(path, { config: { rateLimit } }, (request: Call) =>
    run(request, submitForm, request.body),
  )
}
