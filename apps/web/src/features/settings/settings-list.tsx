import { Avatar, avatarSrc, Icon } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { SignOutButton } from './sign-out-button'
import type { Section } from './use-sections'

function Row(props: { id: string; face: ReactNode; label: string; detail?: string | undefined }) {
  return (
    <Link
      to={`/settings/${props.id}`}
      state={{ fromList: true }}
      className="group flex items-center gap-4 pl-4 active:bg-hover"
    >
      {props.face}
      <span className="flex min-h-17 min-w-0 flex-1 items-center gap-2 border-line border-b py-2.5 pr-4 group-last:border-b-0">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold">{props.label}</span>
          {props.detail && (
            <span className="block truncate text-sm text-muted">{props.detail}</span>
          )}
        </span>
        <span className="text-muted">
          <Icon name="next" size={18} />
        </span>
      </span>
    </Link>
  )
}

/** Trang đầu của Cài đặt trên điện thoại. Mỗi mục mở ra một trang riêng. */
export function SettingsList({ sections }: { sections: Section[][] }) {
  const { t } = useLocale()
  const me = useMe()
  return (
    <main className="phone-scroll wall">
      <h1 className="px-2 pt-3 pb-1 text-[28px] font-bold">{t('settings.title')}</h1>
      {sections.map((group) => (
        <nav
          key={group[0]?.id}
          aria-label={group.map(({ label }) => label).join(', ')}
          className="shrink-0 overflow-hidden rounded-[26px] bg-card"
        >
          {group.map(({ id, icon, label, detail }) =>
            id === 'profile' ? (
              <Row
                key={id}
                id={id}
                label={me.name}
                detail={me.title || me.email}
                face={
                  <Avatar
                    name={me.name}
                    size={52}
                    image={me.avatar ? avatarSrc(me.avatar) : undefined}
                  />
                }
              />
            ) : (
              <Row
                key={id}
                id={id}
                label={label}
                detail={detail}
                face={
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
                    <Icon name={icon} size={20} />
                  </span>
                }
              />
            ),
          )}
        </nav>
      ))}
      <SignOutButton />
    </main>
  )
}
