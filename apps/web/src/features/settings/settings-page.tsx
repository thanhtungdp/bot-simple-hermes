import { cx, Icon, type IconName } from '@simple/ui-web'
import { NavLink, useParams } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useColumns } from '../../lib/use-media'
import { AgentsTab } from './agents-tab'
import { ProfileTab } from './profile-tab'

export default function SettingsPage() {
  const { t } = useLocale()
  const { tab } = useParams()
  const phone = useColumns() === 1
  const canManage = useMe().permissions.includes('agents.manage')
  const tabs: { id: string; icon: IconName; label: string }[] = [
    { id: 'profile', icon: 'user', label: t('settings.profile') },
    ...(canManage ? [{ id: 'agents', icon: 'connect' as const, label: t('settings.agents') }] : []),
  ]
  const current = tabs.find((item) => item.id === tab)?.id ?? 'profile'

  const links = tabs.map(({ id, icon, label }) => (
    <NavLink
      key={id}
      to={`/settings/${id}`}
      aria-current={current === id ? 'page' : undefined}
      className={cx(
        'flex min-h-11 items-center gap-3 rounded-2xl px-4 font-semibold',
        current === id ? 'row-selected' : 'hover:bg-hover',
      )}
    >
      <Icon name={icon} size={20} />
      {label}
    </NavLink>
  ))
  return (
    <div className={cx('flex h-full min-w-0 flex-1', phone && 'flex-col')}>
      <nav
        aria-label={t('settings.title')}
        className={cx(
          'shrink-0 border-line bg-surface p-3',
          phone ? 'border-b' : 'list-column border-r',
        )}
      >
        <h1 className="px-2 pt-2 pb-3 text-2xl font-bold">{t('settings.title')}</h1>
        <div className={cx('flex gap-1', !phone && 'flex-col')}>{links}</div>
      </nav>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-wall p-4 sm:p-6">
        <div className="mx-auto flex max-w-160 flex-col gap-5">
          {current === 'agents' ? <AgentsTab /> : <ProfileTab />}
        </div>
      </main>
    </div>
  )
}
