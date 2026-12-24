import type { ScreenCommand, ScreenNotice } from '@simple/contracts'

/**
 * Một kết nối chở cả hình lẫn thông báo ai đang cầm chuột. noVNC chỉ hiểu hình, nên lớp này tách
 * khung chữ ra và đưa phần còn lại cho nó như một WebSocket bình thường.
 */
export class ScreenChannel {
  binaryType = 'arraybuffer'
  readonly protocol = ''
  onopen: ((event: Event) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  private readonly socket: WebSocket

  constructor(agentId: string, onNotice: (notice: ScreenNotice) => void) {
    const origin = location.origin.replace(/^http/, 'ws')
    this.socket = new WebSocket(`${origin}/ws/screen/${agentId}`)
    this.socket.binaryType = 'arraybuffer'
    this.socket.onopen = (event) => this.onopen?.(event)
    this.socket.onclose = (event) => this.onclose?.(event)
    this.socket.onerror = (event) => this.onerror?.(event)
    this.socket.onmessage = (event) => {
      if (typeof event.data === 'string') onNotice(JSON.parse(event.data))
      else this.onmessage?.(event)
    }
  }

  get readyState() {
    return this.socket.readyState
  }

  send(data: ArrayBuffer | ArrayBufferView<ArrayBuffer>) {
    this.socket.send(data)
  }

  command(command: ScreenCommand) {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(command)
  }

  /** Luôn đóng gọn, để máy chủ biết là người xem rời đi chứ không phải mất mạng. */
  close() {
    this.socket.close(1000)
  }
}
