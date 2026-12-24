import type { Message } from '@simple/contracts'
import type { FastifyInstance } from 'fastify'
import { notFound } from '../../kernel/errors'
import { execute } from '../../kernel/execute'
import type { Services } from '../../platform/services'
import { findActiveHook } from './inbound-hooks.repo'
import { receiveInboundHook } from './operations/receive-inbound-hook'

export function registerInboundHooks(app: FastifyInstance, services: Services) {
  app.post<{ Params: { token: string } }>('/hooks/in/:token', async (request) => {
    const hook = await findActiveHook(services.db, { token: request.params.token })
    if (!hook) throw notFound('link nhận webhook')
    const key = request.headers['idempotency-key']
    const message = await execute(services, receiveInboundHook, request.body, {
      principal: {
        kind: 'inboundHook',
        id: hook.id,
        userId: null,
        name: hook.name,
        permissions: new Set(['chat.write'] as const),
      },
      source: 'hook',
      traceId: request.id,
      log: request.log as never,
      idempotencyKey: typeof key === 'string' ? key.slice(0, 200) : undefined,
    })
    return { ok: true, messageId: (message as Message).id }
  })
}
