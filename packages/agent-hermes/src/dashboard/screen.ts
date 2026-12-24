import { createHash } from 'node:crypto'
import {
  type AgentEndpoint,
  AgentError,
  type AgentScreen,
  type ScreenEvents,
  type ScreenHolder,
} from '@simple/agent-core'
import { z } from 'zod'
import { HermesEvent } from './events'
import { callSignedIn, profileQuery, readJson } from './session'
import { type HermesSocket, openSocket } from './socket'

const START_TIMEOUT_MS = 60_000
const DIAL_TIMEOUT_MS = 15_000
const CLEAN = 1000
/** Mã đóng khác 1000 để Hermes giữ quyền điều khiển cho người vừa mất mạng. */
const LOST = 3000

const Lease = z.looseObject({ holder: z.string(), viewer_hash: z.string().nullish() })
const Status = z.looseObject({
  supported: z.boolean(),
  installed: z.boolean(),
  running: z.boolean(),
  blocker: z.string().nullish(),
  install_command: z.string().nullish(),
  profile_key: z.string(),
  lease: Lease,
})
const Observed = Status.extend({ ticket: z.string(), path: z.string(), viewer_id: z.string() })
const Leased = z.looseObject({ lease: Lease })
const LeaseEvent = Leased.extend({ profile_key: z.string() })
const Config = z.looseObject({
  bot_desktop: z.looseObject({ auto_start: z.boolean().default(false) }).nullish(),
})

const profileOf = ({ profile }: AgentEndpoint) => (profile ? { profile } : {})

async function once<T>(endpoint: AgentEndpoint, use: (socket: HermesSocket) => Promise<T>) {
  const socket = await openSocket(endpoint)
  try {
    return await use(socket)
  } finally {
    socket.close()
  }
}

/** Hermes giấu mã người xem và chỉ báo phần đầu mã băm, để mỗi người tự nhận ra mình. */
const hashOf = (viewer: string) => createHash('sha256').update(viewer).digest('hex').slice(0, 12)

const holderOf = ({ holder, viewer_hash }: z.infer<typeof Lease>, me: string): ScreenHolder => {
  if (holder !== 'human') return 'bot'
  return viewer_hash === hashOf(me) ? 'me' : 'other'
}

function dial(endpoint: AgentEndpoint, { path, ticket }: z.infer<typeof Observed>) {
  const url = new URL(`${endpoint.baseUrl.replace(/^http/, 'ws')}${path}`)
  url.searchParams.set('display_ticket', ticket)
  const stream = new WebSocket(url)
  stream.binaryType = 'arraybuffer'
  return stream
}

const opened = (stream: WebSocket) =>
  new Promise<void>((resolve, reject) => {
    const fail = () => reject(new AgentError('unreachable', 'Chưa nối được tới màn hình của bot'))
    const timer = setTimeout(fail, DIAL_TIMEOUT_MS)
    stream.onopen = () => {
      clearTimeout(timer)
      resolve()
    }
    stream.onclose = fail
    stream.onerror = fail
  })

/**
 * Quyền điều khiển gắn với đúng kết nối đã xin xem, nên kết nối đó phải mở suốt lúc xem. Hermes chặn
 * chuột và phím của người không cầm quyền, Simple không cần đọc luồng hình.
 */
async function open(endpoint: AgentEndpoint, events: ScreenEvents) {
  const socket = await openSocket(endpoint)
  const abort = new AbortController()
  let stream: WebSocket | undefined
  let ended = false
  const end = (code: number) => {
    if (ended) return
    ended = true
    abort.abort()
    stream?.close(code)
    // Kết nối kia đóng trước thì Hermes không biết ai vừa trả quyền.
    setTimeout(() => socket.close(), 1_000)
  }
  try {
    const profile = profileOf(endpoint)
    const seen = await socket.call('display.observe', profile, Observed)
    const { viewer_id, profile_key } = seen
    const early: Uint8Array[] = []
    let ready = false
    stream = dial(endpoint, seen)
    // Hermes gửi lời chào ngay khi nối, trước cả khi phần gọi kịp sẵn sàng nhận.
    stream.onmessage = ({ data }) => {
      if (!(data instanceof ArrayBuffer)) return
      if (ready) events.onData(new Uint8Array(data))
      else early.push(new Uint8Array(data))
    }
    await opened(stream)

    const view = {
      key: profile_key,
      holder: holderOf(seen.lease, viewer_id),
      take: async () => {
        const { lease } = await socket.call(
          'display.lease.acquire',
          { viewer_id, ...profile },
          Leased,
        )
        hold(lease)
      },
      handBack: async () => {
        const who = view.holder === 'me' ? { viewer_id } : { force: true }
        const { lease } = await socket.call('display.lease.release', { ...who, ...profile }, Leased)
        hold(lease)
      },
      send: (data: Uint8Array) => {
        if (stream?.readyState === WebSocket.OPEN) stream.send(new Uint8Array(data))
      },
      close: (lost: boolean) => end(lost ? LOST : CLEAN),
    }
    const hold = (lease: z.infer<typeof Lease>) => {
      const next = holderOf(lease, viewer_id)
      if (next === view.holder) return
      view.holder = next
      events.onHolder(next)
    }
    const drop = () => {
      if (ended) return
      end(LOST)
      events.onClose()
    }
    stream.onclose = drop
    const listen = async () => {
      for await (const raw of socket.events(abort.signal)) {
        const event = HermesEvent.safeParse(raw).data
        if (event?.type !== 'display.lease') continue
        const change = LeaseEvent.safeParse(event.payload).data
        if (change?.profile_key === profile_key) hold(change.lease)
      }
    }
    listen().catch(drop)
    // Người gọi nhận `view` trước rồi mới nhận hình.
    setTimeout(() => {
      ready = true
      for (const data of early) events.onData(data)
    })
    return view
  } catch (error) {
    end(LOST)
    throw error
  }
}

export const screen: AgentScreen = {
  status: async (endpoint) => {
    const config = async () =>
      readJson(await callSignedIn(endpoint, `/api/config${profileQuery(endpoint)}`, 'GET'), Config)
    const [status, { bot_desktop }] = await Promise.all([
      once(endpoint, (socket) => socket.call('display.status', profileOf(endpoint), Status)),
      config(),
    ])
    return {
      installed: status.supported && status.installed,
      running: status.running,
      blocker: status.blocker ?? null,
      installCommand: status.install_command ? 'hermes computer-use screen install' : null,
      autoStart: bot_desktop?.auto_start ?? false,
      key: status.profile_key,
    }
  },
  start: (endpoint) =>
    once(endpoint, async (socket) => {
      await socket.call('display.start', profileOf(endpoint), Status, START_TIMEOUT_MS)
    }),
  stop: (endpoint) =>
    once(endpoint, async (socket) => {
      const params = { force: true, ...profileOf(endpoint) }
      await socket.call('display.stop', params, Status, START_TIMEOUT_MS)
    }),
  setAutoStart: async (endpoint, enabled) => {
    const path = `/api/config${profileQuery(endpoint)}`
    const config = { bot_desktop: { auto_start: enabled } }
    const response = await callSignedIn(endpoint, path, 'PUT', { config })
    await response.body?.cancel()
    if (!response.ok) {
      throw new AgentError('rejected', `Hermes không cho đổi cài đặt này (mã ${response.status})`)
    }
  },
  open,
}
