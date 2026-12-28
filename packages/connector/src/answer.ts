import { request } from 'node:http'
import WebSocket from 'ws'
import type { AgentDriver, Target } from './drivers'
import { drain, type LineStream, type Open, passHeaders, pour, relaySocket } from './line'

const MAX_MESSAGE = 256 * 1024 * 1024
const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]'])
const UNREACHABLE = 502

/** Đường dây chỉ được đi tới agent trên chính máy này, không tới máy khác trong mạng. */
export function localUrl({ origin, path }: Target): URL {
  const url = new URL(path, origin)
  if (!LOCAL.has(url.hostname) || url.origin !== new URL(origin).origin) {
    throw new Error('Đích không nằm trên máy này')
  }
  return url
}

function answerHttp(open: Extract<Open, { kind: 'http' }>, target: Target, stream: LineStream) {
  const call = request(localUrl(target), {
    method: open.method,
    headers: passHeaders(target.headers),
  })
  let answered = false
  call.on('response', (response) => {
    answered = true
    stream.head({
      status: response.statusCode ?? UNREACHABLE,
      headers: passHeaders(response.headers),
    })
    void pour(response, stream)
  })
  call.on('error', () => {
    if (answered) return stream.reset('Đứt giữa chừng')
    stream.head({ status: UNREACHABLE, headers: {} })
    stream.end()
  })
  stream.handle({
    onChunk: (_, body) => drain(call, body),
    onEnd: () => call.end(),
    onClose: (_, lost) => {
      if (lost) call.destroy()
    },
  })
}

function answerSocket(target: Target, stream: LineStream) {
  const url = localUrl(target)
  url.protocol = 'ws:'
  const socket = new WebSocket(url, target.protocols, {
    headers: passHeaders(target.headers, (name) => name.startsWith('sec-websocket-')),
    maxPayload: MAX_MESSAGE,
    perMessageDeflate: false,
  })
  let refused = UNREACHABLE
  socket.on('unexpected-response', (_, response) => {
    refused = response.statusCode ?? UNREACHABLE
    response.destroy()
    socket.terminate()
  })
  const fail = () => {
    stream.head({ status: refused, headers: {} })
    stream.close({ code: 1011, reason: '' })
  }
  socket.on('error', () => {})
  socket.once('close', fail)
  socket.once('open', () => {
    socket.off('close', fail)
    stream.head({ status: 101, headers: {} })
    relaySocket(socket, stream)
  })
}

export function createAnswer(drivers: AgentDriver[], log: (text: string) => void) {
  return async (open: Open, stream: LineStream) => {
    const driver = drivers.find(({ kind }) => kind === open.agent)
    try {
      if (!driver) throw new Error(`Không có trình điều khiển cho ${open.agent}`)
      const target = await driver.route(open)
      if (stream.closed) return
      if (open.kind === 'http') answerHttp(open, target, stream)
      else answerSocket(target, stream)
    } catch (error) {
      log(`Could not reach ${open.agent}: ${error instanceof Error ? error.message : ''}`)
      stream.handle({ onChunk: () => {}, onClose: () => {} })
      stream.head({ status: UNREACHABLE, headers: {} })
      stream.close({ code: 1011, reason: 'Agent chưa sẵn sàng' })
    }
  }
}
