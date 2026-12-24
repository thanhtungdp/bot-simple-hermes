import type { ScreenInstall, ScreenStatus } from '@simple/contracts'
import { Button, Spinner, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { CommandLine } from './command-line'
import { usePoll } from './use-poll'

const SANDBOX_IMAGE = 'nousresearch/hermes-sandbox:desktop'

const running = ({ state }: ScreenInstall) => state === 'running'
const inDocker = (command: string) => `docker exec -u root hermes sh -c "${command}"`
const asRoot = (command: string) => `sudo sh -c "${command}"`

/** Cài màn hình cho bot ngay từ Simple. Hermes không có quyền tự cài thì đưa đúng lệnh để chạy tay. */
export function ScreenSetup({
  agentId,
  status,
  onCheck,
}: {
  agentId: string
  status: ScreenStatus
  /** Đọc lại trạng thái màn hình, khi vừa cài xong hoặc người dùng vừa chạy lệnh. */
  onCheck: () => Promise<void>
}) {
  const { t } = useLocale()
  const read = useCallback(() => api.screen.installProgress(agentId), [agentId])
  const { value: progress, error, refresh } = usePoll(read, running)
  const [busy, setBusy] = useState(false)
  const done = progress?.state === 'done'
  useEffect(() => {
    if (done) void onCheck()
  }, [done, onCheck])

  const during = async (task: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await task()
    } catch (failure) {
      toast(describeError(t, failure))
    }
    setBusy(false)
  }
  const again = (
    <Button variant="secondary" icon="retry" loading={busy} onClick={() => void during(onCheck)}>
      {t('setup.again')}
    </Button>
  )
  const install = (
    <Button
      icon="download"
      loading={busy}
      onClick={() =>
        void during(async () => {
          await api.screen.install(agentId)
          await refresh()
        })
      }
    >
      {t('setup.screenInstall')}
    </Button>
  )

  if (status.setup === 'unsupported') return <p className="text-muted">{t('setup.screenLinux')}</p>
  if (status.setup === 'manual' || status.setup === 'sandbox') {
    const sandbox = status.setup === 'sandbox'
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted">{t(sandbox ? 'setup.screenSandbox' : 'setup.screenManual')}</p>
        {sandbox && <CommandLine>{SANDBOX_IMAGE}</CommandLine>}
        {again}
      </div>
    )
  }
  if (error) return <p className="text-muted">{describeError(t, error)}</p>
  if (!progress) return <Spinner />
  if (progress.state === 'running') {
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="flex items-center gap-3 font-semibold">
          <Spinner size={20} />
          <span className="min-w-0 flex-1 text-left">{t('setup.screenInstalling')}</span>
        </p>
        <p className="truncate font-mono text-[13px] text-muted">
          {progress.line ?? t('setup.starting')}
        </p>
      </div>
    )
  }
  if (progress.state === 'lost') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted">{t('setup.screenLost')}</p>
        {again}
      </div>
    )
  }
  if (progress.state === 'idle' || !status.installCommand) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-left text-muted">{t('setup.screenLead')}</p>
        {install}
      </div>
    )
  }
  const docker = progress.state === 'needsRoot'
  const reason = docker
    ? 'setup.screenDocker'
    : progress.state === 'needsPassword'
      ? 'setup.screenSudo'
      : 'setup.screenFailed'
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-left text-muted">{t(reason)}</p>
      <CommandLine>{(docker ? inDocker : asRoot)(status.installCommand)}</CommandLine>
      <div className="flex flex-wrap gap-2">
        {again}
        {progress.state === 'failed' && install}
      </div>
    </div>
  )
}
