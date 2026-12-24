import { FREE_VOICES } from '@simple/contracts/limits'
import { Select, Spinner, toast } from '@simple/ui-web'
import { useCallback, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { CommandLine } from '../setup/command-line'
import { usePoll } from '../setup/use-poll'
import { VoiceSetup, voiceBusy } from '../setup/voice-setup'

/** Đăng nhập ChatGPT để gọi liền mạch, chạy trên máy chủ Hermes. */
const SIGN_IN = 'hermes auth add openai-codex'

/** Giọng đọc khi gọi thoại. Đổi ngay trên Hermes, không chờ nút Lưu. */
export function VoiceField({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const read = useCallback(() => api.botVoice(agentId), [agentId])
  const { value: status, error, refresh } = usePoll(read, voiceBusy)
  const [chosen, setChosen] = useState<string>()
  if (error) return <p className="text-sm text-muted">{describeError(t, error)}</p>
  if (!status) return <Spinner />
  const { live, provider, voice } = status
  const current = chosen ?? voice ?? provider ?? ''
  const known = FREE_VOICES.some((name) => name === current)
  const change = async (next: string) => {
    if (next === current) return
    setChosen(next)
    try {
      await api.setBotVoice(agentId, next)
      await refresh()
      toast(t('common.saved'))
    } catch (failure) {
      toast(describeError(t, failure))
    }
    setChosen(undefined)
  }
  return (
    <div className="flex flex-col gap-2">
      <VoiceSetup agentId={agentId} check={status} onCheck={refresh} />
      <Select
        label={t('bots.voice')}
        hint={t('bots.voiceHint')}
        options={[
          ...(known ? [] : [{ value: current, label: current || t('bots.voiceDefault') }]),
          ...FREE_VOICES.map((name) => ({ value: name as string, label: t(`bots.voice.${name}`) })),
        ]}
        value={current}
        onChange={(next) => void change(next)}
      />
      <p className="text-[13px] text-muted">{t(live ? 'bots.liveOn' : 'bots.liveOff')}</p>
      {!live && <CommandLine>{SIGN_IN}</CommandLine>}
    </div>
  )
}
