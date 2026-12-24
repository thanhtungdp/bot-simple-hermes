import { Button, Dialog, Spinner } from '@simple/ui-web'
import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { ScreenSetup } from './screen-setup'
import { usePoll } from './use-poll'
import { voiceIssues } from './voice-issues'
import { VoiceSetup, voiceBusy } from './voice-setup'

interface Props {
  agentId: string
  onClose: () => void
}

export function VoiceSetupDialog({
  agentId,
  dashboard = true,
  tune = false,
  onClose,
}: Props & {
  /** Nối bằng khóa API thì không có giọng nói để bật. */
  dashboard?: boolean
  /** Đã gọi được, chỉ còn chuyển sang tiếng Việt. */
  tune?: boolean
}) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const servers = () => {
    onClose()
    void navigate('/settings/agents')
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={t(tune ? 'setup.voiceTune' : 'setup.voice')}
      closeLabel={t('common.close')}
    >
      {dashboard ? (
        <VoiceSteps agentId={agentId} />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p>{t('setup.voiceDashboard')}</p>
          <Button icon="connect" onClick={servers}>
            {t('setup.voiceServers')}
          </Button>
        </div>
      )}
    </Dialog>
  )
}

function VoiceSteps({ agentId }: { agentId: string }) {
  const { t, locale } = useLocale()
  const read = useCallback(() => api.botVoice(agentId), [agentId])
  const { value: check, error, refresh } = usePoll(read, voiceBusy)
  if (error) return <p className="text-muted">{describeError(t, error)}</p>
  if (!check) return <Spinner />
  const { blocking, tuning } = voiceIssues(check, locale)
  if (blocking.length + tuning.length === 0) {
    return <p className="font-semibold">{t('setup.voiceReady')}</p>
  }
  return <VoiceSetup agentId={agentId} check={check} onCheck={refresh} />
}

const never = () => false

export function ScreenSetupDialog({ agentId, onClose }: Props) {
  const { t } = useLocale()
  const read = useCallback(() => api.screen.status(agentId), [agentId])
  const { value: status, error, refresh } = usePoll(read, never)
  return (
    <Dialog open onClose={onClose} title={t('setup.screen')} closeLabel={t('common.close')}>
      {Boolean(error) && <p className="text-muted">{describeError(t, error)}</p>}
      {!status && !error && <Spinner />}
      {status?.installed && <p className="font-semibold">{t('setup.screenReady')}</p>}
      {status && !status.installed && (
        <ScreenSetup agentId={agentId} status={status} onCheck={refresh} />
      )}
    </Dialog>
  )
}
