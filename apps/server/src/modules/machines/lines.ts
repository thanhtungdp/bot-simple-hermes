import { type FoundAgent, type Hello, Line } from '@simple/connector/line'
import type { WebSocket } from 'ws'

const REVOKED = 4401
const REPLACED = 4409
const PING_MS = 15_000

interface Held {
  line: Line
  socket: WebSocket
}

/** Đường dây của các máy đang nối. Mọi đường dây đều ở tiến trình API. */
const held = new Map<string, Held>()

export const lineOf = (machineId: string) => held.get(machineId)?.line

/** Cắt đường dây ngay lập tức, dùng khi khóa của máy vừa bị hủy hoặc thay. */
export function hangUp(machineId: string) {
  const current = held.get(machineId)
  current?.line.end('Máy đã bị ngắt')
  current?.socket.close(REVOKED, 'Khóa đã bị hủy')
}

interface Events {
  onHello: (hello: Hello & { agents: FoundAgent[] }) => void
  /** Gọi đều đặn khi đường dây còn sống. */
  onAlive: () => void
  onEnd: () => void
}

export function holdLine(machineId: string, socket: WebSocket, events: Events) {
  const line = new Line(
    {
      send: (data, sent) => socket.send(data, () => sent()),
      close: () => socket.terminate(),
    },
    { onHello: events.onHello },
    'server',
  )
  const earlier = held.get(machineId)
  held.set(machineId, { line, socket })
  // Máy vừa đổi mạng thì đường cũ có thể còn treo, đường mới luôn được ưu tiên.
  earlier?.line.end('Máy vừa nối lại')
  earlier?.socket.close(REPLACED, 'Máy vừa nối lại')

  let alive = true
  socket.on('pong', () => {
    alive = true
    events.onAlive()
  })
  const timer = setInterval(() => {
    if (!alive) return socket.terminate()
    alive = false
    socket.ping()
  }, PING_MS)
  socket.on('message', (data: Buffer) => line.receive(data))
  socket.on('error', () => {})
  socket.on('close', () => {
    clearInterval(timer)
    line.end('Máy vừa mất kết nối')
    if (held.get(machineId)?.line !== line) return
    held.delete(machineId)
    events.onEnd()
  })
}
