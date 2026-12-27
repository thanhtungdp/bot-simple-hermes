import {
  api,
  ChatEngine,
  type ChatState,
  connect,
  createChatStore,
  dataStoreOf,
} from '@simple/chat-core'
import { addNetworkStateListener } from 'expo-network'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useStore } from 'zustand'
import { version } from '../../package.json'
import { openLocalDb } from '../lib/local-db'
import { openSocket } from '../lib/server'
import { useMe, useSession } from './session'

const Context = createContext<ChatEngine | null>(null)

/** Quá lâu ở nền thì hệ thống đã cắt kết nối mà app chưa hay, nên quay lại là nối mới. */
const STALE_MS = 20_000

/** Sống suốt phiên đăng nhập: một kết nối thời gian thực và một kho dữ liệu cho mọi màn hình. */
export function ChatProvider({ onReady, children }: { onReady: () => void; children: ReactNode }) {
  const [engine, setEngine] = useState<ChatEngine>()
  const { id: userId } = useMe()
  const { expire, refresh } = useSession()

  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ dựng lại khi đổi người dùng
  useEffect(() => {
    let disposed = false
    let dispose = () => {}
    const check = () => void refresh().catch(() => {})
    const start = async () => {
      const db = await openLocalDb(userId)
      if (disposed) return db.close()
      const store = createChatStore()
      const next = new ChatEngine(api, db, store, userId, expire)
      const data = dataStoreOf(next)
      // Máy ảo JS trên điện thoại không xếp chữ giống PostgreSQL, nên xếp theo chữ thì hỏi máy chủ.
      data.wholes.enable({ most: 3_000, viewer: userId })
      void data.hydrate(version)
      await next.hydrate()
      if (disposed) return db.close()
      const link = () =>
        connect(openSocket, {
          onOpen: () => {
            store.setState({ link: 'online' })
            void next.online()
          },
          onMessage: (message) => (message.type === 'me' ? check() : next.receive(message)),
          onDown: () => store.setState({ link: 'offline' }),
          onRejected: (ended) => (ended ? expire() : check()),
        })
      let connection = link()
      let left = 0
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'background') {
          left = Date.now()
          next.trail.save()
        }
        if (state !== 'active') return
        if (left && Date.now() - left > STALE_MS) {
          connection.close()
          connection = link()
        } else connection.wake()
        left = 0
      })
      const network = addNetworkStateListener(({ isConnected }) => {
        if (isConnected) connection.wake()
      })
      dispose = () => {
        app.remove()
        network.remove()
        connection.close()
        next.close()
        db.close()
      }
      setEngine(next)
      onReady()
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
