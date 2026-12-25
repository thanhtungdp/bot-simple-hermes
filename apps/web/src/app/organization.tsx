import { BRAND_NAME } from '@simple/brand'
import { api } from '@simple/chat-core'
import type { Organization } from '@simple/contracts'
import { Logo } from '@simple/ui-web'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'

const KEY = 'simple.organization'
const NONE: Organization = { name: '', logo: null, mail: false, providers: [] }

function readCached(): Organization {
  try {
    return { ...NONE, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return NONE
  }
}

const logoUrl = (id: string, icon = false) =>
  `/v1/organization/logo/${id}${icon ? '?icon=true' : ''}`

interface OrganizationValue {
  organization: Organization
  keep: (next: Organization) => void
  reload: () => Promise<void>
}

const Context = createContext<OrganizationValue | null>(null)

/** Tên và logo của tổ chức, có cả trước khi đăng nhập. Bản đã nhớ dùng khi mất mạng. */
export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [organization, setOrganization] = useState(readCached)
  const value = useMemo(() => {
    const keep = (next: Organization) => {
      localStorage.setItem(KEY, JSON.stringify(next))
      setOrganization(next)
    }
    const reload = async () => keep(await api.organization())
    return { organization, keep, reload }
  }, [organization])

  // Chỉ hỏi máy chủ một lần khi mở app
  useEffect(() => void value.reload().catch(() => {}), [])

  const { name, logo } = organization
  useLayoutEffect(() => {
    document.title = name || BRAND_NAME
    for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel$="icon"]')) {
      link.dataset.original ??= link.getAttribute('href') ?? ''
      link.href = logo ? logoUrl(logo, true) : link.dataset.original
      if (link.rel === 'icon') link.type = logo ? 'image/png' : 'image/svg+xml'
    }
  }, [name, logo])
  return <Context value={value}>{children}</Context>
}

export function useOrganization(): OrganizationValue {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu OrganizationProvider')
  return value
}

/** Logo của tổ chức, chưa đặt thì là logo Simple. */
export function OrganizationLogo({ size }: { size: number }) {
  const { name, logo } = useOrganization().organization
  if (!logo) return <Logo size={size} />
  return (
    <img
      src={logoUrl(logo)}
      alt={name || BRAND_NAME}
      width={size}
      height={size}
      className="rounded-xl bg-surface object-contain p-0.5"
      style={{ width: size, height: size }}
    />
  )
}
