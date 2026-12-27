import { describeError } from '@simple/chat-core'
import { Spinner } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { FormError } from '../auth/form-error'
import { BackupCard } from './backup-card'
import { HealthCard } from './health-card'
import { PhonePushCard } from './phone-push-card'
import { SpeedCard } from './speed-card'
import { useSystem } from './use-system'
import { VersionCard } from './version-card'

export function SystemTab() {
  const { t } = useLocale()
  const state = useSystem()
  const { system, backups, error, load } = state
  return (
    <>
      {error !== undefined && <FormError message={describeError(t, error)} />}
      {!system && error === undefined && <Spinner />}
      {system && (
        <>
          <VersionCard system={system} state={state} />
          <HealthCard system={system} onCheck={load} />
          <SpeedCard speed={system.speed} />
          <PhonePushCard system={system} state={state} />
          <BackupCard system={system} backups={backups ?? []} state={state} />
        </>
      )}
    </>
  )
}
