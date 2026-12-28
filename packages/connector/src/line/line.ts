import { decode, encode, FRAME, type Frame } from './frames'
import { Hello, Open } from './messages'
import { LineStream } from './stream'

/** Không dồn quá chừng này xuống mạng một lúc, để tin gấp không phải xếp sau cả một file. */
const IN_FLIGHT = 128 * 1024
/** Chặn bên kia mở luồng vô hạn. */
const MAX_STREAMS = 500

export interface Wire {
  /** `sent` được gọi khi dữ liệu đã rời khỏi tiến trình này. */
  send: (data: Buffer, sent: () => void) => void
  close: (reason: string) => void
}

export interface LineEvents {
  onHello?: (hello: Hello) => void
  /** Bên kia mở luồng. Không có thì mọi lời mở đều bị từ chối. */
  onOpen?: (open: Open, stream: LineStream) => void
}

/**
 * Ghép nhiều cuộc trao đổi vào một kết nối. Các luồng thay nhau gửi từng mảnh nhỏ, nên gửi video lớn
 * không làm chat và cuộc gọi phải chờ.
 */
export class Line {
  private streams = new Map<number, LineStream>()
  private turns: number[] = []
  private inFlight = 0
  private nextId: number
  private pumping = false
  closed = false

  /** Hai đầu dùng số chẵn và số lẻ để không trùng số luồng. */
  constructor(
    private readonly wire: Wire,
    private readonly events: LineEvents,
    side: 'machine' | 'server',
  ) {
    this.nextId = side === 'server' ? 1 : 2
  }

  hello(hello: Hello) {
    this.write({
      type: FRAME.hello,
      stream: 0,
      last: true,
      body: Buffer.from(JSON.stringify(hello)),
    })
  }

  open(open: Open): LineStream {
    const stream = this.add(this.nextId)
    this.nextId += 2
    stream.open(open)
    if (this.closed) stream.finish({ code: 1006, reason: 'Máy đang tắt' }, true)
    return stream
  }

  receive(data: Buffer) {
    const frame = decode(data)
    if (!frame) return
    try {
      this.accept(frame)
    } catch {
      this.wire.close('Khung không hợp lệ')
    }
  }

  private accept(frame: Frame) {
    if (frame.type === FRAME.hello) {
      this.events.onHello?.(Hello.parse(JSON.parse(frame.body.toString())))
      return
    }
    if (frame.type === FRAME.open) {
      if (this.streams.has(frame.stream)) return
      const stream = this.add(frame.stream)
      const open = Open.safeParse(JSON.parse(frame.body.toString()))
      if (!open.success || !this.events.onOpen || this.streams.size > MAX_STREAMS) {
        stream.reset('Không mở được luồng này')
        return
      }
      this.events.onOpen(open.data, stream)
      return
    }
    // Luồng vừa đóng ở đầu này thì các khung đang trên đường tới không còn ai nhận.
    this.streams.get(frame.stream)?.receive(frame)
  }

  private add(id: number) {
    const stream = new LineStream(id, {
      wake: () => {
        if (!this.turns.includes(id)) this.turns.push(id)
        this.pump()
      },
      send: (frame) => this.write(frame),
      drop: () => this.streams.delete(id),
    })
    this.streams.set(id, stream)
    return stream
  }

  private write(frame: Frame) {
    if (this.closed) return
    const data = encode(frame)
    this.inFlight += data.length
    this.wire.send(data, () => {
      this.inFlight -= data.length
      this.pump()
    })
  }

  /** Mỗi luồng gửi một mảnh rồi nhường luồng kế tiếp. */
  private pump() {
    if (this.pumping || this.closed) return
    this.pumping = true
    while (this.inFlight < IN_FLIGHT) {
      const id = this.turns.shift()
      if (id === undefined) break
      const frame = this.streams.get(id)?.next()
      if (!frame) continue
      this.turns.push(id)
      this.write(frame)
    }
    this.pumping = false
  }

  /** Đứt mạng: mọi cuộc trao đổi dở dang đều được báo để bên gọi thử lại. */
  end(reason: string) {
    if (this.closed) return
    this.closed = true
    for (const stream of [...this.streams.values()]) {
      stream.finish({ code: 1006, reason }, true)
    }
  }
}
