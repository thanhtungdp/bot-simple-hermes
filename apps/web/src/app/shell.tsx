import type { MessageKey } from '@simple/i18n'
import { cx, Icon, type IconName } from '@simple/ui-web'
import { NavLink, Outlet, useMatch } from 'react-router'
import { CallPanel } from '../features/call/call-panel'
import { ForwardHost } from '../features/forward/forward-host'
import { usePushBridge } from '../features/notifications/use-push-bridge'
import { useColumns } from '../lib/use-media'
import { useChat } from './chat-provider'
import { useLocale } from './locale'
import { OrganizationLogo } from './organization'
import { PreviewBar, usePreview } from './preview'
import { useMe } from './session'
import { UserMenu } from './user-menu'

interface NavItem {
  to: string
  icon: IconName
  label: MessageKey
  count?: number
}

function useNavItems(): NavItem[] {
  const { permissions } = useMe()
  const decides = permissions.includes('approvals.decide')
  // Xem thử như người khác thì máy chủ vẫn trả về dữ liệu của chính mình, nên không mở mục này.
  const readsData = permissions.includes('data.read') && !usePreview().preview
  const count = useChat((state) => state.approvals.length + state.reviews.length)
  return [
    { to: '/', icon: 'chat', label: 'nav.chat' },
    ...(readsData ? [{ to: '/data', icon: 'table' as const, label: 'nav.data' as const }] : []),
    { to: '/chart', icon: 'orgChart', label: 'nav.chart' },
    { to: '/files', icon: 'folder', label: 'nav.files' },
    ...(decides
      ? [{ to: '/approvals', icon: 'shield' as const, label: 'nav.approvals' as const, count }]
      : []),
    { to: '/settings', icon: 'settings', label: 'nav.settings' },
  ]
}

function NavItems({ vertical, items }: { vertical: boolean; items: NavItem[] }) {
  const { t } = useLocale()
  const inChat = useMatch('/c/:id/*')
  const opened = (item: NavItem, isActive: boolean) =>
    isActive || (item.to === '/' && Boolean(inChat))
  return items.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cx(
          'flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-semibold',
          vertical ? 'min-h-15 w-16' : 'min-h-14 flex-1',
          opened(item, isActive)
            ? 'bg-rail-active text-rail-active-ink'
            : 'text-rail-ink hover:bg-rail-active/50',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className="relative">
            <Icon name={item.icon} solid={opened(item, isActive)} />
            {Boolean(item.count) && (
              <span className="absolute -top-1.5 -right-3 min-w-4.5 rounded-full bg-danger px-1 text-center text-[11px] leading-4.5 font-bold text-on-signal">
                {item.count}
              </span>
            )}
          </span>
          {t(item.label)}
        </>
      )}
    </NavLink>
  ))
}

export function Shell() {
  usePushBridge()
  const columns = useColumns()
  return (
    <div className="flex h-full flex-col">
      <PreviewBar />
      <CallPanel />
      <ForwardHost />
      <div className="min-h-0 flex-1">{columns > 1 ? <WideShell /> : <PhoneShell />}</div>
    </div>
  )
}

function WideShell() {
  const { t } = useLocale()
  const items = useNavItems()
  const settings = items.filter(({ to }) => to === '/settings')
  return (
    <div className="frame flex h-full pl-[env(safe-area-inset-left)]">
      <nav
        aria-label={t('nav.main')}
        className="pane rail flex w-20 shrink-0 flex-col items-center gap-2 py-4"
      >
        <div className="mb-3">
          <OrganizationLogo size={44} />
        </div>
        <NavItems vertical items={items.filter((item) => !settings.includes(item))} />
        <div className="mt-auto flex flex-col items-center gap-2">
          <NavItems vertical items={settings} />
          <UserMenu />
        </div>
      </nav>
      <Outlet />
    </div>
  )
}

function PhoneShell() {
  const { t } = useLocale()
  const items = useNavItems()
  const inChat = useMatch('/c/:id/*')
  const inSection = useMatch('/settings/:tab')
  return (
    <div className="frame flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
        <Outlet />
      </div>
      {!inChat && !inSection && (
        <nav
          aria-label={t('nav.main')}
          className="pane rail flex gap-2 border-t border-line px-3 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))]"
        >
          <NavItems vertical={false} items={items} />
        </nav>
      )}
    </div>
  )
}
