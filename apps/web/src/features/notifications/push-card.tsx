import { api } from '@simple/chat-core'
import { Button, Switch, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { Card } from '../settings/card'
import { usePush } from './use-push'

export function PushCard() {
  const { t } = useLocale()
  const { state, busy, attempt, enable, disable } = usePush()
  const test = () =>
    attempt(async () => {
      await api.testPush()
      toast(t('push.testSent'))
    })
  return (
    <Card lead title={t('push.title')}>
      {state === 'on' || state === 'off' ? (
        <>
          <Switch
            label={t('push.switch')}
            checked={state === 'on'}
            disabled={busy}
            onChange={(next) => void (next ? enable() : disable())}
          />
          <p className="mt-1 text-sm text-muted">{t('push.hint')}</p>
          {state === 'on' && (
            <Button variant="secondary" icon="bell" className="mt-4" onClick={test}>
              {t('push.sendTest')}
            </Button>
          )}
        </>
      ) : (
        <p className="text-muted">{t(`push.${state}`)}</p>
      )}
    </Card>
  )
}
