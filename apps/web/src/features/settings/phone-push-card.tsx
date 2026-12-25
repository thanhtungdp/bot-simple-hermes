import { api, describeError } from '@simple/chat-core'
import type { System } from '@simple/contracts'
import { Switch } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { Card } from './card'
import type { SystemState } from './use-system'

export function PhonePushCard({ system, state }: { system: System; state: SystemState }) {
  const { t } = useLocale()
  const { busy, error, run } = useTask()
  const save = (pushText: boolean) =>
    run(async () => {
      await api.saveSystem({ pushText })
      await state.load()
    })
  return (
    <Card title={t('push.phoneTitle')}>
      <Switch
        label={t('push.phoneText')}
        checked={system.settings.pushText}
        disabled={busy}
        onChange={(next) => void save(next)}
      />
      <p className="mt-1 text-sm text-muted">{t('push.phoneTextHint')}</p>
      <FormError message={error ? describeError(t, error) : undefined} />
    </Card>
  )
}
