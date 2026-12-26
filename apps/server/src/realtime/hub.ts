import type { LiveMessage } from '@simple/contracts'

export interface Connection {
  userId: string
  send: (data: string) => void
  /** Kiểm tra lại phiên, ngắt nếu không còn được phép. */
  recheck: () => void
}

/** Các kết nối đang mở trong tiến trình này. */
export function createHub() {
  const byUser = new Map<string, Set<Connection>>()

  return {
    add(connection: Connection): () => void {
      const set = byUser.get(connection.userId) ?? new Set()
      byUser.set(connection.userId, set.add(connection))
      return () => {
        set.delete(connection)
        if (set.size === 0) byUser.delete(connection.userId)
      }
    },
    users: () => [...byUser.keys()],
    isEmpty: () => byUser.size === 0,
    publish(userIds: Iterable<string>, message: LiveMessage) {
      const data = JSON.stringify(message)
      for (const userId of userIds) {
        for (const connection of byUser.get(userId) ?? []) connection.send(data)
      }
    },
    recheck(userId: string) {
      for (const connection of byUser.get(userId) ?? []) connection.recheck()
    },
    broadcast(message: LiveMessage) {
      this.publish(byUser.keys(), message)
    },
  }
}

export type Hub = ReturnType<typeof createHub>
