import { themeById, wallpaperById } from '@simple/brand'
import { ApiError, api } from '@simple/chat-core'
import { wipeLocalDb } from '@simple/chat-core/idb'
import type { Me } from '@simple/contracts'
import { applyTheme } from '@simple/ui-web'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { useLocale } from './locale'
import { asPreviewed, type Preview } from './preview'
import { useDark } from './use-dark'

const KEY = 'simple.me'

/** Nhớ người đang đăng nhập để mở app được cả khi mất mạng. Máy chủ vẫn là nơi quyết định quyền. */
function readCached(): Me | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

interface SessionValue {
  /** `undefined` là chưa biết, `null` là chưa đăng nhập. */
  me: Me | null | undefined
  refresh: () => Promise<void>
  /** Đổi ngay trên màn hình. Việc lưu lên máy chủ do nơi gọi lo. */
  patch: (change: Partial<Me>) => void
  signOut: () => Promise<void>
  preview: Preview | null
  setPreview: (preview: Preview | null) => void
  /** Phiên đã hết ở máy chủ. */
  expire: () => void
}

const Context = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(() => readCached() ?? undefined)
  const [preview, setPreview] = useState<Preview | null>(null)
  const { setLocale } = useLocale()

  const value = useMemo<SessionValue>(() => {
    const keep = (next: Me | null) => {
      if (next) localStorage.setItem(KEY, JSON.stringify(next))
      else localStorage.removeItem(KEY)
      setMe(next)
    }
    const refresh = async () => {
      try {
        const next = await api.me()
        keep(next)
        setLocale(next.locale)
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) keep(null)
        else setMe((current) => current ?? null)
      }
    }
    return {
      me,
      preview,
      setPreview,
      refresh,
      patch: (change) => me && keep({ ...me, ...change }),
      expire: () => keep(null),
      signOut: async () => {
        await api.signOut()
        keep(null)
        if (me) await wipeLocalDb(me.id)
      },
    }
  }, [me, preview, setLocale])

  const dark = useDark()
  // Trước khi vẽ, để không thấy theme mặc định nháy qua.
  useLayoutEffect(
    () => applyTheme(themeById(me?.theme, dark), me?.reading, wallpaperById(me?.wallpaper)),
    [me?.theme, me?.reading, me?.wallpaper, dark],
  )

  // Chỉ hỏi máy chủ một lần khi mở app
  useEffect(() => void value.refresh(), [])
  return <Context value={value}>{children}</Context>
}

export function useSession(): SessionValue {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu SessionProvider')
  return value
}

export function useMe(): Me {
  const { me, preview } = useSession()
  if (!me) throw new Error('Màn hình này cần đăng nhập')
  return preview ? asPreviewed(me, preview) : me
}
