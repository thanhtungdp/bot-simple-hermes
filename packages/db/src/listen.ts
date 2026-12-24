import pg from 'pg'

export interface Listener {
  close: () => Promise<void>
}

/** Nghe NOTIFY trên một kết nối riêng, tự nối lại khi đứt. `onReady` chạy sau mỗi lần nối được. */
export function listen(
  url: string,
  channel: string,
  handlers: {
    onNotify: (payload: string) => void
    onReady?: () => void
    onError?: (error: unknown) => void
  },
): Listener {
  let client: pg.Client | undefined
  let timer: NodeJS.Timeout | undefined
  let closed = false

  const retry = () => {
    if (closed || timer) return
    timer = setTimeout(() => {
      timer = undefined
      void connect()
    }, 1_000)
  }

  const connect = async () => {
    const next = new pg.Client({ connectionString: url, keepAlive: true })
    client = next
    next.on('error', (error) => handlers.onError?.(error))
    next.on('end', retry)
    next.on('notification', (message) => handlers.onNotify(message.payload ?? ''))
    try {
      await next.connect()
      await next.query(`listen ${pg.escapeIdentifier(channel)}`)
      handlers.onReady?.()
    } catch (error) {
      handlers.onError?.(error)
      await next.end().catch(() => {})
      retry()
    }
  }

  void connect()
  return {
    close: async () => {
      closed = true
      clearTimeout(timer)
      await client?.end().catch(() => {})
    },
  }
}
