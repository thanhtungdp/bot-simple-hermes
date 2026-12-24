import { cx, Icon, type IconName } from '@simple/ui-web'
import { NavLink, useParams } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useColumns } from '../../lib/use-media'
import { AgentsTab } from './agents-tab'
import { MailCard } from './mail-card'
import { OrganizationCard } from './organization-card'
import { PeopleTab } from './people-tab'
import { ProfileTab } from './profile-tab'
import { SystemTab } from './system-tab'
import { TextTab } from './text-tab'

export default function SettingsPage() {
  const { t } = useLocale()
  const { tab } = useParams()
  const phone = useColumns() === 1
  const { permissions } = useMe()
  const tabs: { id: string; icon: IconName; label: string }[] = [
    { id: 'profile', icon: 'user', label: t('settings.profile') },
    { id: 'text', icon: 'text', label: t('text.title') },
  ]
  if (permissions.includes('users.manage')) {
    tabs.push({ id: 'people', icon: 'users', label: t('people.title') })
  }
  if (permissions.includes('agents.manage')) {
    tabs.push({ id: 'agents', icon: 'connect', label: t('settings.agents') })
  }
  if (permissions.includes('system.manage')) {
    tabs.push({ id: 'organization', icon: 'building', label: t('organization.title') })
    tabs.push({ id: 'system', icon: 'server', label: t('system.title') })
  }
  const current = tabs.find((item) => item.id === tab)?.id ?? 'profile'

  const links = tabs.map(({ id, icon, label }) => (
    <NavLink
      key={id}
      to={`/settings/${id}`}
      aria-current={current === id ? 'page' : undefined}
      className={cx(
        'flex min-h-11 shrink-0 items-center gap-3 rounded-2xl px-4 font-semibold',
        current === id ? 'row-selected' : 'hover:bg-hover',
      )}
    >
      <Icon name={icon} size={20} />
      {label}
    </NavLink>
  ))
  return (
    <div className={cx('frame-gap flex h-full min-w-0 flex-1', phone && 'flex-col')}>
      <nav
        aria-label={t('settings.title')}
        className={cx('pane shrink-0 border-line p-3', phone ? 'border-b' : 'list-column border-r')}
      >
        <h1 className="px-2 pt-2 pb-3 text-2xl font-bold">{t('settings.title')}</h1>
        <div className={cx('flex gap-1', phone ? 'overflow-x-auto' : 'flex-col')}>{links}</div>
      </nav>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto wall p-4 sm:p-6">
        <div className="mx-auto flex max-w-160 flex-col gap-5">
          {current === 'profile' && <ProfileTab />}
          {current === 'text' && <TextTab />}
          {current === 'people' && <PeopleTab />}
          {current === 'organization' && (
            <>
              <OrganizationCard />
              <MailCard />
            </>
          )}
          {current === 'system' && <SystemTab />}
          {current === 'agents' && <AgentsTab />}
        </div>
      </main>
    </div>
  )
}
