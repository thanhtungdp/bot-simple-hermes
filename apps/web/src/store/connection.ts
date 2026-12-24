import type { LiveMessage } from '@simple/contracts'

const SILENCE_MS = 75_000
const MAX_DELAY_MS = 30_000
const SESSION_ENDED = 4401

export interface ConnectionHandlers {
  onOpen: () => void
  onMessage: (message: LiveMessage) => void
  onDown: () => void
  /** Đóng vì hết phiên, hoặc không nối được nên cần kiểm tra lại phiên. */
  onRejected: (sessionEnded: boolean) => void
}

/** Giữ một WebSocket luôn mở: tự nối lại giãn dần, và ngắt kết nối đã chết mà trình duyệt chưa biết. */
export function connect(url: string, handlers: ConnectionHandlers) {
  let socket: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let silence: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let closed = false

  const heard = () => {
    clearTimeout(silence)
    silence = setTimeout(() => socket?.close(), SILENCE_MS)
  }

  const open = () => {
    clearTimeout(retry)
    retry = undefined
    let opened = false
    const current = new WebSocket(url)
    socket = current
    current.onopen = () => {
      opened = true
      attempts = 0
      heard()
      handlers.onOpen()
    }
    current.onmessage = (event) => {
      heard()
      const message = JSON.parse(String(event.data)) as LiveMessage
      if (message.type !== 'beat') handlers.onMessage(message)
    }
    current.onclose = (event) => {
      clearTimeout(silence)
      if (closed || socket !== current) return
      handlers.onDown()
      if (!opened || event.code === SESSION_ENDED) handlers.onRejected(event.code === SESSION_ENDED)
      const delay = Math.min(MAX_DELAY_MS, 1000 * 2 ** attempts) * (0.5 + Math.random() / 2)
      attempts += 1
      retry = setTimeout(open, delay)
    }
  }

  /** Có mạng lại hoặc người dùng quay lại app thì nối ngay, không chờ hết nhịp. */
  const wake = () => {
    if (!closed && retry && document.visibilityState === 'visible') open()
  }
  window.addEventListener('online', wake)
  document.addEventListener('visibilitychange', wake)
  open()

  return {
    close: () => {
      closed = true
      clearTimeout(retry)
      clearTimeout(silence)
      window.removeEventListener('online', wake)
      document.removeEventListener('visibilitychange', wake)
      socket?.close()
    },
  }
}
