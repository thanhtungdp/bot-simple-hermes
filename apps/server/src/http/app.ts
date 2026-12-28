import { randomUUID } from 'node:crypto'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import scalar from '@scalar/fastify-api-reference'
import { sql } from 'drizzle-orm'
import Fastify, { type FastifyInstance, LogController } from 'fastify'
import { createRegistry } from '../kernel/registry'
import { registerMcp } from '../mcp/server'
import { operations } from '../modules'
import { createAuth, registerAuthRoutes } from '../modules/auth'
import { registerBotApi } from '../modules/bot-api'
import { registerFiles } from '../modules/files'
import { registerForms } from '../modules/forms'
import { registerInboundHooks } from '../modules/inbound-hooks'
import { registerMachines } from '../modules/machines'
import { registerOrganization } from '../modules/organization'
import { registerExports } from '../modules/records'
import { registerScreens } from '../modules/screens'
import { registerMaintenanceGate } from '../modules/system'
import { registerAvatars } from '../modules/users'
import type { Logger } from '../platform/logger'
import type { Services } from '../platform/services'
import { startBridge } from '../realtime/bridge'
import { createHub } from '../realtime/hub'
import { registerRealtime } from '../realtime/route'
import { VERSION } from '../version'
import { registerAuth } from './auth'
import { registerErrors } from './errors'
import { buildOpenApi } from './openapi'
import { registerRest } from './rest'

const TRACE_ID = /^[\w-]{8,64}$/

/** Link nhận webhook, biểu mẫu và mã của bot nằm trên đường dẫn nên phải che trước khi ghi log. */
const safeUrl = (url: string) =>
  url.replace(/^(\/hooks\/(?:in|form)\/|\/bot)[^/?]+/, '$1[đã che]').split('?')[0]

function registerRequestLog(app: FastifyInstance) {
  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id)
  })
  app.addHook('onResponse', async (request, reply) => {
    if (request.url.startsWith('/health')) return
    request.log.info(
      {
        method: request.method,
        path: safeUrl(request.url),
        status: reply.statusCode,
        ms: Math.round(reply.elapsedTime),
        actor: request.principal && `${request.principal.kind}:${request.principal.id}`,
      },
      'yêu cầu',
    )
  })
}

export async function createApp(services: Services, logger: Logger): Promise<FastifyInstance> {
  const registry = createRegistry(operations)
  const auth = createAuth(services, logger)
  const hub = createHub()
  const app = Fastify({
    loggerInstance: logger as never,
    logController: new LogController({ disableRequestLogging: true, requestIdLogLabel: 'traceId' }),
    genReqId: (request) => {
      const given = request.headers['x-request-id']
      return typeof given === 'string' && TRACE_ID.test(given) ? given : randomUUID()
    },
    trustProxy: services.config.TRUST_PROXY,
    bodyLimit: 1024 * 1024,
  }) as unknown as FastifyInstance

  registerErrors(app)
  registerRequestLog(app)
  registerMaintenanceGate(app, services)
  registerAuth(app, services, auth)
  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(rateLimit, {
    max: services.config.RATE_LIMIT_PER_MINUTE,
    timeWindow: '1 minute',
    keyGenerator: (request) => request.principal?.id ?? request.ip,
    allowList: (request) => request.url.startsWith('/health'),
  })

  app.get('/health/live', async () => ({ ok: true, version: VERSION }))
  app.get('/health/ready', async (request, reply) => {
    try {
      await services.db.execute(sql`select 1`)
      return { ok: true }
    } catch (error) {
      request.log.error({ err: error }, 'Chưa sẵn sàng')
      return reply.status(503).send({ ok: false })
    }
  })

  const document = buildOpenApi(registry, VERSION)
  app.get('/openapi.json', async () => document)
  await app.register(scalar, {
    routePrefix: '/docs',
    configuration: { url: '/openapi.json', withDefaultFonts: false, hideClientButton: true },
  })

  registerRest(app, services, registry)
  registerMcp(app, services, registry)
  registerInboundHooks(app, services)
  registerForms(app, services)
  await registerBotApi(app, services)
  await registerFiles(app, services)
  registerExports(app, services)
  registerOrganization(app, services)
  registerAvatars(app, services)
  registerAuthRoutes(app, services, auth)
  await registerRealtime(app, services, auth, hub)
  registerScreens(app, services, auth)
  registerMachines(app, services, logger)
  const bridge = startBridge(services, hub, logger)
  app.addHook('onClose', () => bridge.close())
  return app
}
