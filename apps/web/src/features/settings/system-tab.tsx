import { Spinner } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'
import { FormError } from '../auth/form-error'
import { BackupCard } from './backup-card'
import { HealthCard } from './health-card'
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
          <BackupCard system={system} backups={backups ?? []} state={state} />
        </>
      )}
    </>
  )
}
