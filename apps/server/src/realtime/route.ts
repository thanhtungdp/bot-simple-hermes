import websocket from '@fastify/websocket'
import type { LiveMessage } from '@simple/contracts'
import type { FastifyInstance } from 'fastify'
import { createAuthenticator, isSameOrigin, requirePrincipal } from '../http/auth'
import { AppError } from '../kernel/errors'
import type { Auth } from '../modules/auth'
import type { Services } from '../platform/services'
import type { Hub } from './hub'

const CHECK_MS = 30_000
/** Máy khách đọc quá chậm thì ngắt, nối lại sẽ tự đồng bộ phần thiếu. */
const MAX_BUFFERED = 1024 * 1024
/** Đủ cho một lần dán chữ vào màn hình của bot. */
const MAX_PAYLOAD = 256 * 1024
const SESSION_ENDED = 4401

export async function registerRealtime(
  app: FastifyInstance,
  services: Services,
  auth: Auth,
  hub: Hub,
) {
  const authenticate = createAuthenticator(services, auth)
  await app.register(websocket, { options: { maxPayload: MAX_PAYLOAD } })

  app.get(
    '/ws',
    {
      websocket: true,
      preValidation: async (request) => {
        const principal = requirePrincipal(request)
        if (!principal.permissions.has('chat.read')) throw new AppError('forbidden', 'Thiếu quyền')
        if (principal.kind === 'user' && !isSameOrigin(request, services.config.PUBLIC_URL)) {
          throw new AppError('forbidden', 'Kết nối không xuất phát từ app')
        }
      },
    },
    (socket, request) => {
      const { userId } = requirePrincipal(request)
      if (!userId) return socket.close()

      const send = (message: LiveMessage) => socket.send(JSON.stringify(message))
      const checkSession = async () => {
        const current = await authenticate(request).catch(() => undefined)
        if (current === null) socket.close(SESSION_ENDED, 'Phiên đã hết')
        return current
      }
      const remove = hub.add({
        userId,
        send: (data) => {
          if (socket.bufferedAmount > MAX_BUFFERED) socket.terminate()
          else socket.send(data)
        },
        recheck: () => void checkSession().then((current) => current && send({ type: 'me' })),
      })
      let alive = true
      socket.on('pong', () => {
        alive = true
      })
      const timer = setInterval(() => {
        if (!alive) return socket.terminate()
        alive = false
        socket.ping()
        send({ type: 'beat' })
        void checkSession()
      }, CHECK_MS)
      socket.on('error', (error) => request.log.warn({ err: error }, 'WebSocket lỗi'))
      socket.on('close', () => {
        clearInterval(timer)
        remove()
      })
    },
  )
}
