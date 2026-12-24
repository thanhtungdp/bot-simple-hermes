import type { ScreenStatus } from '@simple/contracts'
import { Spinner, Switch, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { ScreenSetup } from '../setup/screen-setup'

/** Cho bot tự bật màn hình. Đổi ngay trên Hermes, không chờ nút Lưu. */
export function ScreenField({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const [status, setStatus] = useState<ScreenStatus>()
  const [error, setError] = useState<unknown>()
  const refresh = useCallback(() => api.screen.status(agentId).then(setStatus, setError), [agentId])
  useEffect(() => void refresh(), [refresh])
  if (error) return <p className="text-sm text-muted">{describeError(t, error)}</p>
  if (!status) return <Spinner />
  if (!status.installed) return <ScreenSetup agentId={agentId} status={status} onCheck={refresh} />
  const change = async (autoStart: boolean) => {
    setStatus({ ...status, autoStart })
    try {
      await api.screen.setAutoStart(agentId, autoStart)
    } catch (failure) {
      setStatus(status)
      toast(describeError(t, failure))
    }
  }
  return (
    <div>
      <Switch
        label={t('bots.screenAuto')}
        checked={status.autoStart}
        onChange={(on) => void change(on)}
      />
      <p className="text-[13px] text-muted">{t('bots.screenAutoHint')}</p>
    </div>
  )
}
