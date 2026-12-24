import type { ScreenView } from '@simple/agent-core'
import type { ScreenNotice } from '@simple/contracts'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { createAuthenticator, isSameOrigin, requirePrincipal } from '../../http/auth'
import { AppError } from '../../kernel/errors'
import { execute } from '../../kernel/execute'
import type { AnyOperation } from '../../kernel/operation'
import type { Services } from '../../platform/services'
import { screenOf } from '../agents'
import type { Auth } from '../auth'
import { handBackScreen, takeScreen, watchScreen } from './operations/control-screen'

const CHECK_MS = 30_000
/** Mạng của người xem chậm hơn hình quá nhiều thì ngắt để nối lại từ hình mới nhất. */
const MAX_BUFFERED = 16 * 1024 * 1024
/** Trình duyệt đóng trang hoặc đóng bảng xem, khác với mất mạng. */
const CLEAN = new Set([1000, 1001])
const ENDED = 4001
const NO_LONGER_ALLOWED = 4403

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message.slice(0, 100) : 'Lỗi không rõ'

/** Chuyển hình của bot tới trình duyệt. Người xem không bao giờ nối thẳng tới Hermes. */
export function registerScreens(app: FastifyInstance, services: Services, auth: Auth) {
  const authenticate = createAuthenticator(services, auth)
  /** Tên người đang cầm chuột của từng màn hình. */
  const holders = new Map<string, string>()

  const run = (request: FastifyRequest, op: AnyOperation, id: string) =>
    execute(
      services,
      op,
      { id },
      {
        principal: requirePrincipal(request),
        source: 'app',
        traceId: request.id,
        log: request.log as never,
      },
    )

  app.get<{ Params: { id: string } }>(
    '/ws/screen/:id',
    {
      websocket: true,
      preValidation: async (request) => {
        const { kind } = requirePrincipal(request)
        if (kind !== 'user' || !isSameOrigin(request, services.config.PUBLIC_URL)) {
          throw new AppError('forbidden', 'Kết nối không xuất phát từ app')
        }
        await run(request, watchScreen, request.params.id)
      },
    },
    (socket, request) => {
      const { id } = request.params
      const { name } = requirePrincipal(request)
      let view: ScreenView | undefined
      let place = ''
      let closed: { lost: boolean } | undefined

      const tell = (error?: string) => {
        if (!view) return
        const { holder } = view
        if (holder === 'bot') holders.delete(place)
        const notice: ScreenNotice = {
          holder,
          name: holder === 'other' ? (holders.get(place) ?? null) : null,
          ...(error && { error }),
        }
        socket.send(JSON.stringify(notice))
      }
      const command = async (text: string) => {
        if (!view) return
        try {
          if (text === 'take') {
            await run(request, takeScreen, id)
            holders.set(place, name)
            await view.take()
          }
          if (text === 'handBack') {
            await run(request, handBackScreen, id)
            await view.handBack()
          }
          tell()
        } catch (error) {
          tell(messageOf(error))
        }
      }
      const open = async () => {
        const { screen, endpoint, serverId } = await screenOf(services, id)
        const next = await screen.open(endpoint, {
          onData: (data) => {
            if (socket.bufferedAmount > MAX_BUFFERED) socket.terminate()
            else socket.send(data)
          },
          onHolder: () => tell(),
          onClose: () => socket.close(ENDED, 'Màn hình đã tắt hoặc mất kết nối'),
        })
        if (closed) return next.close(closed.lost)
        view = next
        place = `${serverId}:${next.key}`
        tell()
      }

      socket.on('message', (data: Buffer, binary: boolean) => {
        if (binary) view?.send(data)
        else void command(data.toString())
      })
      let alive = true
      socket.on('pong', () => {
        alive = true
      })
      const timer = setInterval(async () => {
        if (!alive) return socket.terminate()
        alive = false
        socket.ping()
        const current = await authenticate(request).catch(() => undefined)
        if (current === undefined || current?.permissions.has('agents.manage')) return
        socket.close(NO_LONGER_ALLOWED, 'Không còn quyền xem')
        view?.close(false)
      }, CHECK_MS)
      socket.on('error', (error) => request.log.warn({ err: error }, 'Kết nối xem màn hình lỗi'))
      socket.on('close', (code) => {
        clearInterval(timer)
        closed = { lost: !CLEAN.has(code) }
        view?.close(closed.lost)
      })
      open().catch((error) => {
        request.log.warn({ err: error }, 'Chưa mở được màn hình của bot')
        socket.close(ENDED, 'Chưa mở được màn hình')
      })
    },
  )
}
