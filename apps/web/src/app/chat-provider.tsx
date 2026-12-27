import {
  api,
  ChatEngine,
  type ChatState,
  connect,
  createChatStore,
  dataStoreOf,
} from '@simple/chat-core'
import { openLocalDb } from '@simple/chat-core/idb'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { version } from '../../package.json'
import { useMe, useSession } from './session'

const Context = createContext<ChatEngine | null>(null)

const openSocket = () => new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws`)

/** Sống suốt phiên đăng nhập: một kết nối thời gian thực và một kho dữ liệu cho mọi màn hình. */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [engine, setEngine] = useState<ChatEngine>()
  const { id: userId } = useMe()
  const { expire, refresh } = useSession()

  // Chỉ dựng lại khi đổi người dùng
  useEffect(() => {
    let disposed = false
    let dispose = () => {}
    const start = async () => {
      const db = await openLocalDb(userId)
      if (disposed) return db.close()
      const store = createChatStore()
      const next = new ChatEngine(api, db, store, userId, expire)
      // Bảng dữ liệu xem lần trước cũng nằm trên máy, để tải lại trang là thấy ngay.
      const data = dataStoreOf(next)
      // Trình duyệt dùng cùng bộ quy tắc xếp chữ tiếng Việt với PostgreSQL.
      data.wholes.enable({ most: 10_000, viewer: userId, compare: new Intl.Collator('vi').compare })
      await Promise.all([data.hydrate(version), next.hydrate()])
      if (disposed) return db.close()
      const connection = connect(openSocket, {
        onOpen: () => {
          store.setState({ link: 'online' })
          void next.online()
        },
        onMessage: (message) => (message.type === 'me' ? void refresh() : next.receive(message)),
        onDown: () => store.setState({ link: 'offline' }),
        onRejected: (ended) => (ended ? expire() : void refresh()),
      })
      const wake = () => {
        if (document.visibilityState === 'visible') connection.wake()
      }
      window.addEventListener('online', wake)
      document.addEventListener('visibilitychange', wake)
      dispose = () => {
        window.removeEventListener('online', wake)
        document.removeEventListener('visibilitychange', wake)
        connection.close()
        next.close()
        db.close()
      }
      setEngine(next)
    }
    void start()
    return () => {
      disposed = true
      dispose()
      setEngine(undefined)
    }
  }, [userId])

  return engine && <Context value={engine}>{children}</Context>
}

export function useEngine(): ChatEngine {
  const engine = useContext(Context)
  if (!engine) throw new Error('Thiếu ChatProvider')
  return engine
}

export const useChat = <T,>(select: (state: ChatState) => T): T =>
  useStore(useEngine().store, select)
