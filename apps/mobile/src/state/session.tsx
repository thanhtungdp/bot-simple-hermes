import { ApiError, api } from '@simple/chat-core'
import type { Me, Organization } from '@simple/contracts'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { wipeLocalDb } from '../lib/local-db'
import { chooseServer, forgetSession, serverOrigin } from '../lib/server'
import { useLocale } from './locale'

const ME = 'simple.me'
const ORGANIZATION = 'simple.organization'

function cached<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

interface SessionValue {
  /** Địa chỉ máy chủ, rỗng khi mới cài app. */
  origin: string
  organization: Organization | null
  /** Hỏi thử địa chỉ này. Đúng là máy chủ Simple thì nhớ lại. */
  connect: (origin: string) => Promise<void>
  me: Me | null
  refresh: () => Promise<void>
  /** Đổi ngay trên màn hình. Việc lưu lên máy chủ do nơi gọi lo. */
  patch: (change: Partial<Me>) => void
  signOut: () => Promise<void>
  /** Phiên đã hết ở máy chủ. */
  expire: () => void
}

const Context = createContext<SessionValue | null>(null)

/** Mở app là vào thẳng bằng dữ liệu đã nhớ, rồi mới hỏi lại máy chủ. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [origin, setOrigin] = useState(serverOrigin)
  const [me, setMe] = useState(() => cached<Me>(ME))
  const [organization, setOrganization] = useState(() => cached<Organization>(ORGANIZATION))
  const { setLocale } = useLocale()
  const current = useRef(me)

  const value = useMemo<SessionValue>(() => {
    const keep = (next: Me | null) => {
      current.current = next
      if (next) localStorage.setItem(ME, JSON.stringify(next))
      else {
        localStorage.removeItem(ME)
        forgetSession()
      }
      setMe(next)
    }
    const loadOrganization = async () => {
      const next = await api.organization()
      if (typeof next?.name !== 'string') throw new ApiError(404, 'unknown', '')
      localStorage.setItem(ORGANIZATION, JSON.stringify(next))
      setOrganization(next)
    }
    return {
      origin,
      organization,
      me,
      connect: async (next) => {
        const before = serverOrigin()
        chooseServer(next)
        try {
          await loadOrganization()
        } catch (error) {
          chooseServer(before)
          throw error
        }
        setOrigin(next)
      },
      refresh: async () => {
        void loadOrganization().catch(() => {})
        try {
          const next = await api.me()
          keep(next)
          setLocale(next.locale)
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error
          keep(null)
        }
      },
      patch: (change) => {
        if (current.current) keep({ ...current.current, ...change })
      },
      expire: () => keep(null),
      signOut: async () => {
        const leaving = current.current
        await api.signOut()
        keep(null)
        if (leaving) await wipeLocalDb(leaving.id)
      },
    }
  }, [origin, organization, me, setLocale])

  // Chỉ hỏi máy chủ một lần khi mở app. Mất mạng thì dùng tiếp dữ liệu đã nhớ.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy đúng một lần
  useEffect(() => {
    if (current.current) void value.refresh().catch(() => {})
  }, [])
  return <Context value={value}>{children}</Context>
}

export function useSession(): SessionValue {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu SessionProvider')
  return value
}

export function useMe(): Me {
  const { me } = useSession()
  if (!me) throw new Error('Màn hình này cần đăng nhập')
  return me
}
