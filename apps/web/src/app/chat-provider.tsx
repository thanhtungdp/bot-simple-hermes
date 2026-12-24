import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { api } from '../lib/api'
import { openLocalDb } from '../lib/local-db'
import { type ChatState, createChatStore } from '../store/chat-store'
import { connect } from '../store/connection'
import { ChatEngine } from '../store/engine'
import { useMe, useSession } from './session'

const Context = createContext<ChatEngine | null>(null)

const socketUrl = () => `${location.origin.replace(/^http/, 'ws')}/ws`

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
      await next.hydrate()
      if (disposed) return db.close()
      const connection = connect(socketUrl(), {
        onOpen: () => {
          store.setState({ link: 'online' })
          void next.sync()
        },
        onMessage: (message) => (message.type === 'me' ? void refresh() : next.receive(message)),
        onDown: () => store.setState({ link: 'offline' }),
        onRejected: (ended) => (ended ? expire() : void refresh()),
      })
      dispose = () => {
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
