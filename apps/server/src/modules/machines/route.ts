import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { execute } from '../../kernel/execute'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { createGate } from './gate'
import { connectorFile, installScript } from './install'
import { holdLine } from './lines'
import { findByCode, findByToken, saveHello, setSeen } from './machines.repo'
import { pairMachine } from './operations/pair-machine'

/** Đủ cho một văn phòng cài nhiều máy cùng lúc, quá ít để dò mã. */
const PAIRS_PER_MINUTE = 20

const Pairing = z.object({ code: z.string().max(100).catch('') })

const tokenOf = (request: FastifyRequest) =>
  /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1]

/** Lối vào của các máy chạy agent: lệnh cài, đổi mã và đường dây. */
export function registerMachines(app: FastifyInstance, services: Services, log: Logger) {
  const { db, config } = services
  app.get('/connect', async (_, reply) =>
    reply
      .type('text/x-shellscript; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(installScript(new URL(config.PUBLIC_URL).origin)),
  )
  app.get('/connect/connector.cjs', async (request, reply) => {
    const file = await connectorFile()
    reply.header('etag', `"${file.sha256}"`).header('x-content-sha256', file.sha256)
    if (request.headers['if-none-match']?.includes(file.sha256)) return reply.status(304).send()
    return reply.type('text/javascript; charset=utf-8').send(file.body)
  })
  const rateLimit = {
    max: PAIRS_PER_MINUTE,
    timeWindow: '1 minute',
    keyGenerator: (request: FastifyRequest) => `pair:${request.ip}`,
  }
  app.post('/connect/pair', { config: { rateLimit } }, async (request) => {
    const { code } = Pairing.parse(request.body)
    return execute(services, pairMachine, request.body, {
      principal: {
        kind: 'machine',
        ...(await findByCode(db, code)),
        userId: null,
        permissions: new Set(),
      },
      source: 'hook',
      traceId: request.id,
      log: request.log as never,
    })
  })

  const known = new WeakMap<object, string>()
  app.get(
    '/ws/machine',
    {
      websocket: true,
      preValidation: async (request, reply) => {
        const token = tokenOf(request)
        const machine = token ? await findByToken(db, token) : undefined
        if (!machine) return reply.status(401).send()
        known.set(request, machine.id)
      },
    },
    (socket, request) => {
      const id = known.get(request)
      if (!id) return socket.close()
      const save = (task: Promise<unknown>) =>
        void task.catch((error) => log.warn({ err: error, machine: id }, 'Chưa ghi được máy'))
      log.info({ machine: id }, 'Máy đã nối')
      save(setSeen(db, id, new Date()))
      holdLine(id, socket, {
        onHello: ({ version, hostname, platform, agents }) =>
          save(saveHello(db, id, { version, hostname, platform, agents })),
        onAlive: () => save(setSeen(db, id, new Date())),
        onEnd: () => {
          log.info({ machine: id }, 'Máy đã ngắt')
          save(setSeen(db, id, null))
        },
      })
    },
  )

  const gate = createGate(services, log)
  app.addHook('onListen', () => gate.listen())
  app.addHook('onClose', async () => gate.close())
}
