import { createHash } from 'node:crypto'
import type { WebSocket as Stream } from 'ws'

type Params = Record<string, unknown>

/** Màn hình giả: chào khi vừa nối, và chỉ nhận chuột phím của người đang cầm quyền. */
export function mockDisplay(announce: (type: string, payload: Params) => void) {
  const state = {
    installed: true,
    running: true,
    autoStart: false,
    holder: null as string | null,
    received: [] as string[],
    closed: [] as number[],
  }
  const tickets = new Map<string, string>()
  const streams = new Set<Stream>()
  let count = 0

  const lease = () => ({
    holder: state.holder ? 'human' : 'agent',
    viewer_hash:
      state.holder && createHash('sha256').update(state.holder).digest('hex').slice(0, 12),
  })
  const status = () => ({
    supported: true,
    installed: state.installed,
    running: state.running,
    blocker: null,
    install_command: state.installed ? null : 'apt-get …',
    profile_key: 'default',
    lease: lease(),
  })
  const pass = (holder: string | null) => {
    state.holder = holder
    announce('display.lease', { profile_key: 'default', lease: lease() })
    return { lease: lease() }
  }
  return {
    state,
    answer(method: string, params: Params): unknown {
      switch (method) {
        case 'display.start':
          state.running = true
          return status()
        case 'display.stop':
          state.running = false
          for (const stream of streams) stream.close(4001)
          return status()
        case 'display.observe': {
          count += 1
          tickets.set(`hinh-${count}`, `nguoi-${count}`)
          const viewer = { ticket: `hinh-${count}`, viewer_id: `nguoi-${count}` }
          return { ...status(), ...viewer, path: '/api/display/ws' }
        }
        case 'display.lease.acquire':
          return pass(String(params.viewer_id))
        case 'display.lease.release':
          return pass(null)
        default:
          return status()
      }
    },
    connect(stream: Stream, ticket: string) {
      const viewer = tickets.get(ticket)
      if (!tickets.delete(ticket)) return stream.close(4401)
      streams.add(stream)
      stream.send(Buffer.from('RFB 003.008\n'))
      stream.on('message', (data) => {
        if (state.holder === viewer) state.received.push(String(data))
      })
      stream.on('close', (code) => {
        streams.delete(stream)
        state.closed.push(code)
        if (code === 1000 && state.holder === viewer) pass(null)
      })
    },
  }
}
