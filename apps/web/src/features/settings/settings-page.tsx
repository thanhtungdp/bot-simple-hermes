import { cx, Icon, IconButton } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { NavLink, useLocation, useNavigate, useParams } from 'react-router'
import { useLocale } from '../../app/locale'
import { useColumns } from '../../lib/use-media'
import { PeopleTab } from '../accounts/people-tab'
import { PushCard } from '../notifications/push-card'
import { AgentsTab } from './agents-tab'
import { ApiTab } from './api-tab'
import { MailCard } from './mail-card'
import { OrganizationCard } from './organization-card'
import { ProfileTab } from './profile-tab'
import { SettingsList } from './settings-list'
import { SystemTab } from './system-tab'
import { TextTab } from './text-tab'
import { ThemeTab } from './theme-tab'
import { type Section, useSections } from './use-sections'

const PAGES: Record<string, ReactNode> = {
  profile: <ProfileTab />,
  theme: <ThemeTab />,
  text: <TextTab />,
  notifications: <PushCard />,
  people: <PeopleTab />,
  agents: <AgentsTab />,
  api: <ApiTab />,
  organization: (
    <>
      <OrganizationCard />
      <MailCard />
    </>
  ),
  system: <SystemTab />,
}

export default function SettingsPage() {
  const { tab } = useParams()
  const phone = useColumns() === 1
  const sections = useSections()
  const current = sections.flat().find(({ id }) => id === tab)
  if (!phone) return <WideSettings sections={sections} current={current?.id ?? 'theme'} />
  if (!current) return <SettingsList sections={sections} />
  return <PhoneSection key={current.id} section={current} />
}

function PhoneSection({ section }: { section: Section }) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const { state } = useLocation()
  // Mở từ danh sách thì lùi lại, để nút quay lại của điện thoại không phải bấm hai lần.
  const back = () => (state?.fromList ? navigate(-1) : navigate('/settings', { replace: true }))
  return (
    <div className="frame-gap flex h-full min-w-0 flex-1 flex-col">
      <header className="pane flex h-16 shrink-0 items-center gap-2 border-line border-b px-2">
        <IconButton icon="back" label={t('common.back')} onClick={back} />
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{section.label}</h1>
      </header>
      <main className="phone-scroll wall pb-[calc(12px+env(safe-area-inset-bottom))]">
        {PAGES[section.id]}
      </main>
    </div>
  )
}

function WideSettings({ sections, current }: { sections: Section[][]; current: string }) {
  const { t } = useLocale()
  // Hồ sơ mở từ ảnh của mình ở góc trái dưới.
  const listed = sections.flat().filter(({ id }) => id !== 'profile')
  return (
    <div className="frame-gap flex h-full min-w-0 flex-1">
      <nav
        aria-label={t('settings.title')}
        className="pane list-column shrink-0 overflow-y-auto border-line border-r p-3"
      >
        <h1 className="px-2 pt-2 pb-3 text-2xl font-bold">{t('settings.title')}</h1>
        <div className="flex flex-col gap-1">
          {listed.map(({ id, icon, label }) => (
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
          ))}
        </div>
      </nav>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto wall p-4 sm:p-6">
        <div
          className={cx(
            'mx-auto flex flex-col gap-5',
            // Bảng người dùng có nhiều cột nên cần rộng hơn các trang khác.
            current === 'people' ? 'max-w-280' : 'max-w-160',
          )}
        >
          {PAGES[current]}
        </div>
      </main>
    </div>
  )
}
