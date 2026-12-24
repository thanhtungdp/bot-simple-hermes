import { cx, HoldMenu, toast } from '@simple/ui-web'
import { useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'
import { describeError } from '../lib/describe-error'
import { useLocale } from './locale'
import { MyFace } from './my-face'
import { useMe, useSession } from './session'

/** Ảnh của mình ở góc trái dưới. Bấm vào để mở hồ sơ, đổi giao diện hoặc đăng xuất. */
export function UserMenu() {
  const { t } = useLocale()
  const { name, title, email } = useMe()
  const { signOut } = useSession()
  const navigate = useNavigate()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const active = useMatch('/settings/profile')
  const close = () => setOpen(false)
  const go = (path: string) => () => {
    close()
    navigate(path)
  }
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={t('nav.account', { name })}
        title={name}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cx(
          'grid size-13 place-items-center rounded-full',
          active || open ? 'bg-rail-active' : 'hover:bg-rail-active/50',
        )}
      >
        <MyFace size={42} />
      </button>
      {open && (
        <HoldMenu
          label={t('nav.account', { name })}
          moreLabel={t('message.more')}
          anchor={button.current}
          side="right"
          align="end"
          top={
            <span className="block min-w-0 px-4 py-2">
              <span className="block truncate font-bold">{name}</span>
              <span className="block truncate text-sm text-muted">{title || email}</span>
            </span>
          }
          actions={[
            { icon: 'user', label: t('settings.profile'), onClick: go('/settings/profile') },
            { icon: 'palette', label: t('settings.look'), onClick: go('/settings/theme') },
            {
              icon: 'signOut',
              label: t('settings.signOut'),
              onClick: () => {
                close()
                signOut().catch((error) => toast(describeError(t, error)))
              },
            },
          ]}
          onClose={close}
        />
      )}
    </>
  )
}
