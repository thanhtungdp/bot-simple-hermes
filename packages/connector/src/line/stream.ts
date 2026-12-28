import { FRAME, type Frame, type FrameType } from './frames'
import { Close, Head } from './messages'

/** Mảnh nhỏ thì tin chat chen được vào giữa một file lớn. */
export const CHUNK = 16 * 1024
/** Mỗi luồng được gửi trước chừng này byte khi bên kia chưa đọc kịp. */
export const WINDOW = 1024 * 1024

const EMPTY = Buffer.alloc(0)
const json = (value: object) => Buffer.from(JSON.stringify(value))

export type ChunkKind = 'data' | 'text' | 'binary'

export interface StreamHandler {
  onHead?: (head: Head) => void
  /** Trả về lời hứa thì bên gửi chờ tới khi phần này được dùng xong. */
  onChunk: (kind: ChunkKind, body: Buffer, last: boolean) => void | Promise<void>
  onEnd?: () => void
  /** Luôn được gọi đúng một lần, kể cả khi đứt đường dây. `lost` là bị cắt ngang. */
  onClose: (close: Close, lost: boolean) => void
}

interface Queued {
  type: FrameType
  body: Buffer
  last: boolean
  sent?: () => void
}

/** Một cuộc trao đổi trên đường dây. `Line` quyết định lúc nào luồng nào được gửi. */
export class LineStream {
  private queue: Queued[] = []
  private credit = WINDOW
  private closing = false
  private ended = { here: false, there: false }
  private handler: StreamHandler | undefined
  private early: (() => void)[] = []
  closed = false

  constructor(
    readonly id: number,
    private readonly line: { wake: () => void; send: (frame: Frame) => void; drop: () => void },
  ) {}

  /** Tin tới trước khi gắn phần xử lý thì được giữ lại rồi trao đúng thứ tự. */
  handle(handler: StreamHandler) {
    this.handler = handler
    for (const deliver of this.early.splice(0)) deliver()
  }

  open(open: object) {
    this.push({ type: FRAME.open, body: json(open), last: true })
  }

  head(head: Head) {
    this.push({ type: FRAME.head, body: json(head), last: true })
  }

  /** Lời hứa xong khi phần này đã rời hàng chờ, dùng để hãm bên đọc nguồn. */
  write(kind: ChunkKind, body: Buffer, last = true): Promise<void> {
    if (this.closed || this.closing) return Promise.resolve()
    return new Promise((sent) => {
      let at = 0
      do {
        const part = body.subarray(at, at + CHUNK)
        at += CHUNK
        const done = at >= body.length
        const item = { type: FRAME[kind], body: part, last: last && done }
        this.queue.push(done ? { ...item, sent } : item)
      } while (at < body.length)
      this.line.wake()
    })
  }

  end() {
    if (this.closing) return
    this.push({ type: FRAME.end, body: EMPTY, last: true })
  }

  close(close: Close) {
    if (this.closing) return
    this.push({ type: FRAME.close, body: json(close), last: true })
    this.closing = true
  }

  reset(reason: string) {
    if (this.closed) return
    this.line.send({
      type: FRAME.reset,
      stream: this.id,
      last: true,
      body: json({ code: 1011, reason: reason.slice(0, 100) }),
    })
    this.finish({ code: 1011, reason }, true)
  }

  private push(item: Queued) {
    if (this.closed || this.closing) return
    this.queue.push(item)
    this.line.wake()
  }

  /** Khung kế tiếp được phép gửi, hoặc trống khi không có gì hay bên kia chưa đọc kịp. */
  next(): Frame | undefined {
    const item = this.queue[0]
    if (!item || (item.body.length > 0 && this.credit <= 0 && this.counts(item.type))) return
    this.queue.shift()
    if (this.counts(item.type)) this.credit -= item.body.length
    item.sent?.()
    if (item.type === FRAME.end) {
      this.ended.here = true
      if (this.ended.there) this.finish({ code: 1000, reason: '' }, false)
    }
    if (item.type === FRAME.close) this.finish({ code: 1000, reason: '' }, false)
    return { type: item.type, stream: this.id, last: item.last, body: item.body }
  }

  private counts(type: FrameType) {
    return type === FRAME.data || type === FRAME.text || type === FRAME.binary
  }

  receive(frame: Frame) {
    if (frame.type === FRAME.credit) {
      this.credit += frame.body.readUInt32BE(0)
      this.line.wake()
      return
    }
    if (this.handler) this.deliver(frame)
    else this.early.push(() => this.deliver(frame))
  }

  private deliver({ type, body, last }: Frame) {
    if (this.closed) return
    if (type === FRAME.head) this.handler?.onHead?.(Head.parse(JSON.parse(body.toString())))
    if (type === FRAME.data) this.take('data', body, last)
    if (type === FRAME.text) this.take('text', body, last)
    if (type === FRAME.binary) this.take('binary', body, last)
    if (type === FRAME.end) {
      this.ended.there = true
      this.handler?.onEnd?.()
      if (this.ended.here) this.finish({ code: 1000, reason: '' }, false)
    }
    if (type === FRAME.close || type === FRAME.reset) {
      this.finish(Close.parse(JSON.parse(body.toString())), type === FRAME.reset)
    }
  }

  private take(kind: ChunkKind, body: Buffer, last: boolean) {
    const used = () => {
      if (this.closed || body.length === 0) return
      const credit = Buffer.allocUnsafe(4)
      credit.writeUInt32BE(body.length)
      this.line.send({ type: FRAME.credit, stream: this.id, last: true, body: credit })
    }
    const using = this.handler?.onChunk(kind, body, last)
    if (using) using.then(used, () => this.reset('Không nhận được dữ liệu'))
    else used()
  }

  /** Dọn luồng. Gọi khi đóng êm và cả khi đứt đường dây. */
  finish(close: Close, lost: boolean) {
    if (this.closed) return
    this.closed = true
    const waiting = this.queue.splice(0)
    for (const { sent } of waiting) sent?.()
    this.line.drop()
    const tell = () => this.handler?.onClose(close, lost)
    if (this.handler) tell()
    else this.early.push(tell)
  }
}
