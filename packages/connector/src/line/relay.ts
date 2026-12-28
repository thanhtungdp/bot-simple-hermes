import type { IncomingHttpHeaders } from 'node:http'
import type { Readable, Writable } from 'node:stream'
import type WebSocket from 'ws'
import type { RawData } from 'ws'
import type { ChunkKind, LineStream } from './stream'

/** Chỉ có nghĩa giữa hai máy kề nhau, không được chuyển tiếp. */
const HOP = new Set([
  'connection',
  'content-length',
  'expect',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])
/** Bên nhận chưa đọc kịp thì tạm ngừng đọc nguồn. */
const MAX_WAITING = 512 * 1024

export function passHeaders(headers: IncomingHttpHeaders, drop?: (name: string) => boolean) {
  const kept: Record<string, string | string[]> = {}
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined && !HOP.has(name) && !drop?.(name)) kept[name] = value
  }
  return kept
}

const bytesOf = (data: RawData) =>
  Array.isArray(data)
    ? Buffer.concat(data)
    : Buffer.isBuffer(data)
      ? data
      : Buffer.from(new Uint8Array(data))

/** Đọc nguồn theo đúng nhịp mà đường dây gửi được. */
export async function pour(source: Readable, stream: LineStream) {
  try {
    for await (const chunk of source) {
      if (stream.closed) return
      await stream.write('data', chunk as Buffer)
    }
    stream.end()
  } catch {
    stream.reset('Đứt giữa chừng')
  }
}

export const drain = (target: Writable, body: Buffer): void | Promise<void> => {
  if (target.write(body) || target.destroyed) return
  return new Promise((resolve) => {
    const done = () => {
      target.off('drain', done)
      target.off('close', done)
      resolve()
    }
    target.on('drain', done)
    target.on('close', done)
  })
}

/** Mã đóng mà chuẩn WebSocket cho phép chương trình tự gửi. */
const sendable = (code: number) => (code >= 3000 && code <= 4999) || code === 1000 || code === 1011

/** Nối một WebSocket với một luồng, giữ nguyên ranh giới tin, loại tin và mã đóng. */
export function relaySocket(socket: WebSocket, stream: LineStream) {
  let waiting = 0
  socket.on('message', (data: RawData, binary: boolean) => {
    const body = bytesOf(data)
    waiting += body.length
    if (waiting > MAX_WAITING) socket.pause()
    void stream.write(binary ? 'binary' : 'text', body).then(() => {
      waiting -= body.length
      if (socket.isPaused && waiting <= MAX_WAITING) socket.resume()
    })
  })
  socket.on('error', () => {})
  socket.on('close', (code, reason) =>
    stream.close({ code: sendable(code) ? code : 1011, reason: reason.toString() }),
  )
  stream.handle({
    onChunk: (kind: ChunkKind, body, last) =>
      new Promise((resolve, reject) => {
        if (socket.readyState !== socket.OPEN) return resolve()
        const options = { binary: kind !== 'text', fin: last }
        socket.send(body, options, (error) => (error ? reject(error) : resolve()))
      }),
    onClose: ({ code, reason }, lost) => {
      if (lost) socket.terminate()
      else socket.close(sendable(code) ? code : 1000, reason.slice(0, 100))
    },
  })
}
