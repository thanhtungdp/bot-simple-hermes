import { FREE_VOICES } from '@simple/contracts/limits'
import { Select, Spinner, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'

/** Giọng đọc khi gọi thoại. Đổi ngay trên Hermes, không chờ nút Lưu. */
export function VoiceField({ agentId }: { agentId: string }) {
  const { t } = useLocale()
  const [status, setStatus] = useState<Awaited<ReturnType<typeof api.botVoice>>>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    api.botVoice(agentId).then(setStatus, setError)
  }, [agentId])
  if (error) return <p className="text-sm text-muted">{describeError(t, error)}</p>
  if (!status) return <Spinner />
  const { live, provider, voice } = status
  const known = FREE_VOICES.some((name) => name === voice)
  const current = voice ?? provider ?? ''
  const change = async (next: string) => {
    if (next === current) return
    setStatus({ ...status, voice: next })
    try {
      await api.setBotVoice(agentId, next)
      toast(t('common.saved'))
    } catch (failure) {
      setStatus(status)
      toast(describeError(t, failure))
    }
  }
  return (
    <div className="flex flex-col gap-2">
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
    </div>
  )
}
