import type { System } from '@simple/contracts'
import { momentLabel } from '@simple/i18n'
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

const isNewer = (next: string, current: string) =>
  next.localeCompare(current, undefined, { numeric: true }) > 0

function Progress({ system, waiting }: { system: System; waiting: boolean }) {
  const { t, locale } = useLocale()
  const { update } = system
  if (waiting || update?.state === 'running') {
    return (
      <p role="status" className="flex items-center gap-3 font-semibold text-accent">
        <Spinner size={20} />
        {waiting || !update ? t('system.updateWaiting') : t(`system.step.${update.step}`)}
      </p>
    )
  }
  if (!update) return null
  const time = momentLabel(update.at, locale)
  if (update.state === 'failed') return <FormError message={t('system.updateFailed', { time })} />
  return <p className="text-sm text-muted">{t('system.updateDone', { time })}</p>
}

export function VersionCard({ system, state }: { system: System; state: SystemState }) {
  const { t } = useLocale()
  const { version, latest, canUpdate, settings } = system
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useTask()
  const next = latest && isNewer(latest.version, version) ? latest.version : undefined
  const note = () => {
    if (next) return t('system.newVersion', { version: next })
    return t(latest ? 'system.upToDate' : 'system.unknownLatest')
  }
  const act = (task: () => Promise<unknown>) =>
    run(async () => {
      await task()
      await state.load()
    })
  return (
    <Card title={t('system.version')}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-55">
            <p className="font-semibold">{t('system.current', { version })}</p>
            <p className="text-sm text-muted">{note()}</p>
          </div>
          {next && canUpdate ? (
            <Button disabled={state.busy} onClick={() => setConfirming(true)}>
              {t('system.update')}
            </Button>
          ) : (
            <Button variant="secondary" loading={busy} onClick={() => act(api.checkVersion)}>
              {t('system.check')}
            </Button>
          )}
        </div>
        {next && !canUpdate && <p className="text-sm">{t('system.updateByHand')}</p>}
        <Progress system={system} waiting={state.waitingUpdate} />
        <FormError message={error ? describeError(t, error) : undefined} />
        <Switch
          label={t('system.autoCheck')}
          checked={settings.checkUpdates}
          onChange={(checkUpdates) => act(() => api.saveSystem({ checkUpdates }))}
        />
      </div>
      {confirming && next && (
        <ConfirmDialog
          title={t('system.updateTitle', { version: next })}
          body={t('system.updateConfirm')}
          action={t('system.update')}
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            await state.askUpdate()
            setConfirming(false)
          }}
        />
      )}
    </Card>
  )
}
