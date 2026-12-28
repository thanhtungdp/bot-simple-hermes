import { expect, it } from 'vitest'
import { Line, type LineEvents, type LineStream, WINDOW } from '.'

const OPEN = { kind: 'http', agent: 'hermes', method: 'GET', path: '/', headers: {} } as const
const CLOSED = { onClose: () => {} }

/** Hai đầu nối nhau qua một đường mạng chậm, mỗi nhịp chở được `perTick` byte. */
function connect(machine: LineEvents, perTick = Number.POSITIVE_INFINITY) {
  const wire = (other: () => Line) => {
    const waiting: { data: Buffer; sent: () => void }[] = []
    let running = false
    const tick = () => {
      let room = perTick
      while (room > 0) {
        const item = waiting.shift()
        if (!item) break
        room -= item.data.length
        item.sent()
        other().receive(item.data)
      }
      if (waiting.length > 0) setImmediate(tick)
      else running = false
    }
    return {
      send: (data: Buffer, sent: () => void) => {
        waiting.push({ data, sent })
        if (running) return
        running = true
        setImmediate(tick)
      },
      close: () => {},
    }
  }
  const server: Line = new Line(
    wire(() => far),
    {},
    'server',
  )
  const far: Line = new Line(
    wire(() => server),
    machine,
    'machine',
  )
  return { server, far }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

it('file lớn tới đủ, đúng thứ tự', async () => {
  const file = Buffer.alloc(5 * 1024 * 1024 + 7, 'abc')
  const { server } = connect({
    onOpen: (_, stream) => {
      stream.handle({ onChunk: () => {}, ...CLOSED })
      stream.head({ status: 200, headers: { 'content-type': 'video/mp4' } })
      void stream.write('data', file)
      stream.end()
    },
  })
  const got: Buffer[] = []
  const head = await new Promise((resolve) => {
    let seen: unknown
    const stream = server.open(OPEN)
    stream.handle({
      onHead: (value) => (seen = value),
      onChunk: (_, body) => void got.push(body),
      onEnd: () => resolve(seen),
      ...CLOSED,
    })
    stream.end()
  })
  expect(head).toEqual({ status: 200, headers: { 'content-type': 'video/mp4' } })
  expect(Buffer.concat(got).equals(file)).toBe(true)
})

it('tin nhắn chen được vào giữa file lớn đang gửi', async () => {
  let fileBytes = 0
  let atMessage = -1
  const size = 8 * 1024 * 1024
  const { server } = connect(
    {
      onOpen: (open, stream) =>
        stream.handle({
          onChunk: (_, body) => {
            if (open.path === '/tin') atMessage = fileBytes
            else fileBytes += body.length
          },
          ...CLOSED,
        }),
    },
    64 * 1024,
  )
  const file = server.open({ ...OPEN, path: '/file' })
  file.handle({ onChunk: () => {}, ...CLOSED })
  const sent = file.write('data', Buffer.alloc(size))
  await expect.poll(() => fileBytes).toBeGreaterThan(0)
  const before = fileBytes
  const chat = server.open({ ...OPEN, path: '/tin' })
  chat.handle({ onChunk: () => {}, ...CLOSED })
  await chat.write('text', Buffer.from('chào'))
  await expect.poll(() => atMessage).toBeGreaterThanOrEqual(0)
  // Chỉ phải chờ phần đã nằm trên đường mạng, không phải cả file.
  expect(atMessage - before).toBeLessThan(512 * 1024)
  await sent
  await expect.poll(() => fileBytes).toBe(size)
})

it('bên nhận chưa đọc kịp thì bên gửi dừng, luồng khác vẫn chạy', async () => {
  const release: (() => void)[] = []
  let got = 0
  let other = 0
  const { server } = connect({
    onOpen: (open, stream) =>
      stream.handle({
        onChunk: (_, body) => {
          if (open.path !== '/cham') {
            other += body.length
            return
          }
          got += body.length
          return new Promise((resolve) => release.push(resolve))
        },
        ...CLOSED,
      }),
  })
  const slow = server.open({ ...OPEN, path: '/cham' })
  slow.handle({ onChunk: () => {}, ...CLOSED })
  void slow.write('data', Buffer.alloc(3 * WINDOW))
  await settle()
  expect(got).toBe(WINDOW)
  const quick = server.open({ ...OPEN, path: '/nhanh' })
  quick.handle({ onChunk: () => {}, ...CLOSED })
  await quick.write('data', Buffer.alloc(1000))
  await settle()
  expect(other).toBe(1000)
  const free = setInterval(() => {
    for (const go of release.splice(0)) go()
  }, 1)
  await expect.poll(() => got).toBe(3 * WINDOW)
  clearInterval(free)
})

it('đứt đường dây thì mọi luồng dở dang đều được báo, mở luồng mới cũng báo ngay', async () => {
  const { server } = connect({
    onOpen: (_, stream) => stream.handle({ onChunk: () => {}, ...CLOSED }),
  })
  const lost: boolean[] = []
  const watch = (stream: LineStream) =>
    stream.handle({ onChunk: () => {}, onClose: (_, cut) => void lost.push(cut) })
  watch(server.open(OPEN))
  await settle()
  server.end('Mất mạng')
  watch(server.open(OPEN))
  expect(lost).toEqual([true, true])
})
