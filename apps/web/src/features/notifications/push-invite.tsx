import { Button, Icon, IconButton } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { usePush } from './use-push'

const DISMISSED = 'simple.pushInvite'

/** Lời mời bật thông báo, chỉ hiện khi bật được ngay và chưa từng bị bỏ qua. */
export function PushInvite() {
  const { t } = useLocale()
  const { state, busy, enable } = usePush()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED) !== null)
  if (dismissed || state !== 'off') return null
  const dismiss = () => {
    localStorage.setItem(DISMISSED, '1')
    setDismissed(true)
  }
  return (
    <div className="mx-3 mb-2 rounded-2xl bg-secondary p-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-accent">
          <Icon name="bell" />
        </span>
        <p className="min-w-0 flex-1 text-sm">{t('push.invite')}</p>
        <IconButton
          icon="close"
          label={t('common.close')}
          className="-mt-2 -mr-2"
          onClick={dismiss}
        />
      </div>
      <Button className="mt-1 w-full" loading={busy} onClick={enable}>
        {t('push.enable')}
      </Button>
    </div>
  )
}
