import type { VoiceCheck } from '@simple/contracts'
import { Button, Spinner, toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { voiceIssues } from './voice-issues'

export const voiceBusy = ({ install }: VoiceCheck) => install.state === 'running'

/** Nói rõ bot còn thiếu gì để gọi thoại, và một nút để Hermes tự bật phần miễn phí. */
export function VoiceSetup({
  agentId,
  check,
  onCheck,
}: {
  agentId: string
  check: VoiceCheck
  onCheck: () => Promise<void>
}) {
  const { t, locale } = useLocale()
  const [busy, setBusy] = useState(false)
  const { blocking, tuning } = voiceIssues(check, locale)
  const { install } = check
  if (install.state === 'running') {
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="flex items-center gap-3 font-semibold">
          <Spinner size={20} />
          <span className="min-w-0 flex-1">{t('setup.voiceInstalling')}</span>
        </p>
        <p className="truncate font-mono text-[13px] text-muted">
          {install.line ?? t('setup.starting')}
        </p>
      </div>
    )
  }
  if (blocking.length + tuning.length === 0) return null
  const start = async () => {
    setBusy(true)
    try {
      // Đồng nghiệp dùng giao diện tiếng Anh không được đổi ngược phần nghe tiếng Việt.
      await api.setUpBotVoice(agentId, check.hearingLanguage === 'vi' ? 'vi' : locale)
      await onCheck()
    } catch (error) {
      toast(describeError(t, error))
    }
    setBusy(false)
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {[...blocking, ...tuning].map(({ key, name }) => (
          <li key={key}>{t(key, { name: name ?? '' })}</li>
        ))}
      </ul>
      {install.state === 'failed' && (
        <p className="text-sm text-danger">
          {t('setup.voiceFailed', { line: install.line ?? '' })}
        </p>
      )}
      <p className="text-[13px] text-muted">
        {tuning.some(({ key }) => key === 'setup.voiceModel') && `${t('setup.voiceDownload')} `}
        {t('setup.shared')}
      </p>
      <Button icon={blocking.length ? 'download' : 'mic'} loading={busy} onClick={start}>
        {t(blocking.length ? 'setup.voiceFree' : 'setup.voiceVietnamese')}
      </Button>
    </div>
  )
}
