import { api } from '@simple/chat-core'
import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { useAct } from '../../lib/act'
import { type PushState, resumePush, turnOffPush, turnOnPush } from '../../lib/push'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { Button } from '../../ui/button'
import { Card } from '../../ui/screen'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { Toggle } from '../../ui/toggle'

export function PushCard() {
  const { t } = useLocale()
  const act = useAct()
  const { busy, run } = useTask()
  const [state, setState] = useState<PushState>()
  const channel = t('push.channel')

  // Quay lại từ cài đặt của điện thoại thì xem quyền đã đổi chưa.
  useEffect(() => {
    const check = () =>
      resumePush(channel)
        .then(setState)
        .catch(() => setState('notReady'))
    void check()
    const watch = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check()
    })
    return () => watch.remove()
  }, [channel])

  const change = (on: boolean) =>
    run(() => act(async () => setState(await (on ? turnOnPush(channel, true) : turnOffPush()))))
  const test = () =>
    run(() =>
      act(async () => {
        await api.testPush()
        toast(t('push.testSent'))
      }),
    )
  if (!state) return null
  return (
    <Card title={t('push.title')}>
      {state === 'notReady' && <Txt tone="muted">{t('push.notReady')}</Txt>}
      {state === 'blocked' && (
        <>
          <Txt tone="muted">{t('push.blocked')}</Txt>
          <Button variant="secondary" onPress={() => void Linking.openSettings()}>
            {t('push.phoneSettings')}
          </Button>
        </>
      )}
      {(state === 'on' || state === 'off') && (
        <Toggle
          label={t('push.switch')}
          hint={t('push.hint')}
          value={state === 'on'}
          disabled={busy}
          onChange={change}
        />
      )}
      {state === 'on' && (
        <Button variant="secondary" icon="bell" loading={busy} onPress={test}>
          {t('push.sendTest')}
        </Button>
      )}
    </Card>
  )
}
