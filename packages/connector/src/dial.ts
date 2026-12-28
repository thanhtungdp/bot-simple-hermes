import { hostname, platform } from 'node:os'
import WebSocket from 'ws'
import { createAnswer } from './answer'
import type { AgentDriver } from './drivers'
import { LINE_VERSION, Line } from './line'
import { VERSION } from './version'

const MIN_WAIT_MS = 1_000
const MAX_WAIT_MS = 30_000
/** Simple hỏi thăm mỗi 15 giây. Im lặng lâu hơn thế này là đường dây đã chết, ví dụ máy vừa ngủ dậy. */
const SILENCE_MS = 45_000
/** Chưa có agent nào dùng được thì hỏi dày hơn, vì người dùng thường đang ngồi cài nó. */
const FIND_SOON_MS = 20_000
const FIND_AGAIN_MS = 5 * 60_000
const UNAUTHORIZED = 401
/** Quản trị vừa bấm Ngắt máy. */
export const REVOKED = 4401

export interface Dial {
  server: string
  token: string
  drivers: AgentDriver[]
  log: (text: string) => void
  onConnected?: () => void
  /** Mã không còn dùng được: nối lại cũng vô ích. */
  onRevoked: () => void
}

/** Giữ một đường dây tới Simple, đứt thì tự nối lại. */
export function dial({ server, token, drivers, log, onConnected, onRevoked }: Dial) {
  const url = `${server.replace(/^http/, 'ws')}/ws/machine`
  let wait = MIN_WAIT_MS
  let stopped = false
  let socket: WebSocket
  let again: NodeJS.Timeout | undefined

  const connect = () => {
    let revoked = false
    socket = new WebSocket(url, {
      headers: { authorization: `Bearer ${token}` },
      perMessageDeflate: false,
      handshakeTimeout: 15_000,
      maxPayload: 1024 * 1024,
    })
    const current = socket
    const answer = createAnswer(drivers, log)
    const line = new Line(
      {
        send: (data, sent) => current.send(data, () => sent()),
        close: () => current.terminate(),
      },
      { onOpen: (open, stream) => void answer(open, stream) },
      'machine',
    )
    let silence: NodeJS.Timeout
    const heard = () => {
      clearTimeout(silence)
      silence = setTimeout(() => current.terminate(), SILENCE_MS)
    }
    let told = ''
    const greet = async () => {
      const found = await Promise.all(drivers.map((driver) => driver.find()))
      const agents = found.filter((agent) => agent !== undefined)
      const ready = agents.some(({ problem }) => !problem)
      if (JSON.stringify(agents) === told) return ready
      told = JSON.stringify(agents)
      line.hello({
        line: LINE_VERSION,
        version: VERSION,
        hostname: hostname().slice(0, 200),
        platform: platform(),
        agents,
      })
      return ready
    }
    let looking: NodeJS.Timeout | undefined
    // Hermes có thể được cài hoặc nâng cấp sau khi máy đã nối.
    const look = async () => {
      const ready = await greet()
      if (!line.closed) looking = setTimeout(look, ready ? FIND_AGAIN_MS : FIND_SOON_MS)
    }
    current.on('open', () => {
      log('Connected to Simple')
      wait = MIN_WAIT_MS
      heard()
      void look()
      onConnected?.()
    })
    current.on('ping', heard)
    current.on('message', (data: Buffer) => {
      heard()
      line.receive(data)
    })
    current.on('unexpected-response', (_, response) => {
      revoked = response.statusCode === UNAUTHORIZED
      response.destroy()
      current.terminate()
    })
    current.on('error', () => {})
    current.on('close', (code) => {
      clearTimeout(silence)
      clearTimeout(looking)
      line.end('Mất kết nối tới Simple')
      if (stopped) return
      if (revoked || code === REVOKED) return onRevoked()
      log(`Connection lost, trying again in ${Math.round(wait / 1000)}s`)
      // Lệch nhau một chút để nhiều máy không cùng gọi lại một lúc khi Simple khởi động lại.
      again = setTimeout(connect, wait + Math.random() * 1000)
      wait = Math.min(wait * 2, MAX_WAIT_MS)
    })
  }
  connect()
  return () => {
    stopped = true
    clearTimeout(again)
    socket.close(1000)
    for (const driver of drivers) driver.stop()
  }
}
