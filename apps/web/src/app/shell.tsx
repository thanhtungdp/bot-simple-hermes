import { cx, Icon, type IconName, Logo } from '@simple/ui-web'
import { NavLink, Outlet, useMatch } from 'react-router'
import { useColumns } from '../lib/use-media'
import { useLocale } from './locale'

const ITEMS = [
  { to: '/', icon: 'chat', label: 'nav.chat' },
  { to: '/settings', icon: 'settings', label: 'nav.settings' },
] as const satisfies { to: string; icon: IconName; label: string }[]

function NavItems({ vertical }: { vertical: boolean }) {
  const { t } = useLocale()
  const inChat = useMatch('/c/:id/*')
  return ITEMS.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cx(
          'flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[12px] font-semibold',
          vertical ? 'min-h-15 w-16' : 'min-h-14 flex-1',
          isActive || (item.to === '/' && inChat)
            ? 'bg-rail-active text-rail-active-ink'
            : 'text-rail-ink hover:bg-rail-active/50',
        )
      }
    >
      <Icon name={item.icon} />
      {t(item.label)}
    </NavLink>
  ))
}

export function Shell() {
  const { t } = useLocale()
  const inChat = useMatch('/c/:id/*')
  if (useColumns() > 1) {
    return (
      <div className="flex h-full pl-[env(safe-area-inset-left)]">
        <nav
          aria-label={t('nav.main')}
          className="flex w-20 shrink-0 flex-col items-center gap-2 bg-rail py-4"
        >
          <div className="mb-3">
            <Logo size={40} />
          </div>
          <NavItems vertical />
        </nav>
        <Outlet />
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
        <Outlet />
      </div>
      {!inChat && (
        <nav
          aria-label={t('nav.main')}
          className="flex gap-2 border-t border-line bg-rail px-3 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))]"
        >
          <NavItems vertical={false} />
        </nav>
      )}
    </div>
  )
}
