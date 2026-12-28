import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'
import { drain, passHeaders, pour, relaySocket } from '@simple/connector/line'
import { type WebSocket, WebSocketServer } from 'ws'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { readAddress } from './address'
import { lineOf } from './lines'

/** Mã đóng và tiêu đề báo cho adapter biết là máy đang tắt, khác với agent đang lỗi. */
const MACHINE_OFF = 4503
const OFF_HEADER = { 'x-simple-machine': 'off' }
const MAX_MESSAGE = 256 * 1024 * 1024

/**
 * Cổng nội bộ: lời gọi HTTP và WebSocket của api và worker đi vào đây rồi chạy theo đường dây tới
 * agent trên máy. Nhờ vậy adapter của mọi loại agent dùng được cho cả hai cách nối.
 */
export function createGate(services: Services, log: Logger) {
  const answer = (request: IncomingMessage, response: ServerResponse) => {
    const place = readAddress(services, request.url ?? '')
    if (!place) return response.writeHead(404).end()
    const line = lineOf(place.machineId)
    if (!line) {
      request.resume()
      return response.writeHead(503, OFF_HEADER).end()
    }
    const stream = line.open({
      kind: 'http',
      agent: place.kind,
      method: request.method ?? 'GET',
      path: place.path,
      headers: passHeaders(request.headers),
    })
    stream.handle({
      onHead: ({ status, headers }) => response.writeHead(status, headers),
      onChunk: (_, body) => drain(response, body),
      onEnd: () => response.end(),
      onClose: (_, lost) => {
        if (response.writableEnded) return
        if (!lost) response.end()
        else if (response.headersSent) response.destroy()
        else response.writeHead(503, lineOf(place.machineId) ? {} : OFF_HEADER).end()
      },
    })
    // Bên gọi bỏ cuộc giữa chừng thì máy cũng ngừng gửi.
    response.on('close', () => {
      if (!response.writableEnded) stream.reset('Bên gọi đã ngắt')
    })
    void pour(request, stream)
  }

  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE,
    perMessageDeflate: false,
  })
  const upgrade = (request: IncomingMessage, raw: Duplex, head: Buffer) => {
    const place = readAddress(services, request.url ?? '')
    if (!place) return raw.end('HTTP/1.1 404 Not Found\r\n\r\n')
    const accept = (use: (socket: WebSocket) => void) =>
      sockets.handleUpgrade(request, raw, head, use)
    const line = lineOf(place.machineId)
    if (!line) return accept((socket) => socket.close(MACHINE_OFF, 'Máy đang tắt'))
    const stream = line.open({
      kind: 'ws',
      agent: place.kind,
      path: place.path,
      headers: passHeaders(request.headers, (name) => name.startsWith('sec-websocket-')),
    })
    const giveUp = () => stream.reset('Bên gọi đã ngắt')
    raw.once('close', giveUp)
    let opened = false
    stream.handle({
      onHead: ({ status }) => {
        if (status !== 101) return
        opened = true
        raw.off('close', giveUp)
        accept((socket) => relaySocket(socket, stream))
      },
      onChunk: () => {},
      onClose: () => {
        if (!opened) raw.end('HTTP/1.1 502 Bad Gateway\r\n\r\n')
      },
    })
  }

  const server = createServer(answer)
  // File lớn qua mạng chậm mất hơn 5 phút mặc định của Node.
  server.requestTimeout = 0
  server.on('upgrade', upgrade)
  const { port } = new URL(services.config.LINE_URL)
  return {
    listen: () =>
      new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(Number(port || 80), services.config.HOST, () => {
          server.off('error', reject)
          server.on('error', (error) => log.error({ err: error }, 'Cổng nội bộ tới các máy lỗi'))
          resolve()
        })
      }),
    close: () => {
      sockets.close()
      server.closeAllConnections()
      server.close()
    },
  }
}
