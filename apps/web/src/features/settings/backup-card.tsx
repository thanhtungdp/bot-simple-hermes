import type { Backup, MaintenanceTask, System } from '@simple/contracts'
import { fileSize, momentLabel } from '@simple/i18n'
import { Button, Spinner, Switch } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { Card } from './card'
import { ConfirmDialog } from './confirm-dialog'
import type { SystemState } from './use-system'

function TaskNote({ task }: { task: MaintenanceTask }) {
  const { t } = useLocale()
  const restore = task.kind === 'restore'
  if (task.state === 'done') {
    return (
      <p role="status" className="text-sm text-muted">
        {t(restore ? 'backup.restored' : 'backup.done')}
      </p>
    )
  }
  if (task.state === 'failed') {
    if (task.error === 'disk-full') return <FormError message={t('backup.diskFull')} />
    return <FormError message={t(restore ? 'backup.restoreFailed' : 'backup.failed')} />
  }
  return (
    <p role="status" className="flex items-center gap-3 font-semibold text-accent">
      <Spinner size={20} />
      {t(restore ? 'backup.restoring' : 'backup.running')}
    </p>
  )
}

export function BackupCard(props: { system: System; backups: Backup[]; state: SystemState }) {
  const { t, locale } = useLocale()
  const { system, backups, state } = props
  const [chosen, setChosen] = useState<Backup>()
  const { busy, error, run } = useTask()
  const act = (task: () => Promise<unknown>) =>
    run(async () => {
      await task()
      await state.load()
    })
  const toggle = (nightlyBackup: boolean) => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    return act(() => api.saveSystem({ nightlyBackup, ...(nightlyBackup && { timeZone }) }))
  }
  return (
    <Card
      title={t('backup.title')}
      action={
        <Button
          variant="secondary"
          loading={busy}
          disabled={state.busy}
          onClick={() => act(api.startBackup)}
        >
          {t('backup.now')}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Switch
          label={t('backup.nightly')}
          checked={system.settings.nightlyBackup}
          onChange={toggle}
        />
        <p className="text-sm text-muted">{t('backup.hint')}</p>
        {system.task && <TaskNote task={system.task} />}
        <FormError message={error ? describeError(t, error) : undefined} />
        {backups.length === 0 && <p className="text-muted">{t('backup.empty')}</p>}
        <ul className="flex flex-col divide-y divide-line">
          {backups.map((backup) => (
            <li
              key={backup.id}
              className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 py-2"
            >
              <div className="min-w-0">
                <p className="font-semibold">{momentLabel(backup.createdAt, locale)}</p>
                <p className="text-sm text-muted">
                  {fileSize(backup.bytes, locale)}, {t(`backup.reason.${backup.reason}`)}
                </p>
              </div>
              <Button variant="quiet" disabled={state.busy} onClick={() => setChosen(backup)}>
                {t('backup.restore')}
              </Button>
            </li>
          ))}
        </ul>
      </div>
      {chosen && (
        <ConfirmDialog
          danger
          title={t('backup.restoreTitle', { time: momentLabel(chosen.createdAt, locale) })}
          body={t('backup.restoreConfirm')}
          action={t('backup.restore')}
          onClose={() => setChosen(undefined)}
          onConfirm={async () => {
            await api.startRestore(chosen.id)
            await state.load()
            setChosen(undefined)
          }}
        />
      )}
    </Card>
  )
}
