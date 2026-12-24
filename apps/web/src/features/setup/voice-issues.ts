import type { VoiceCheck } from '@simple/contracts'
import type { Locale, MessageKey } from '@simple/i18n'

/** Hai cỡ này nghe sai tiếng Việt nhiều. */
const WEAK_MODELS = ['tiny', 'base']
const WHY = {
  off: 'setup.voiceOff',
  account: 'setup.voiceAccount',
  install: 'setup.voiceInstall',
} satisfies Record<string, MessageKey>

export interface VoiceIssues {
  /** Chưa gọi được. */
  blocking: { key: MessageKey; name?: string }[]
  /** Gọi được nhưng chưa hợp với người nói tiếng Việt. */
  tuning: { key: MessageKey; name?: string }[]
}

/** Gọi liền mạch thì dịch vụ kia tự nghe và nói, không dùng các phần dưới đây. */
export function voiceIssues(check: VoiceCheck, locale: Locale): VoiceIssues {
  if (check.live) return { blocking: [], tuning: [] }
  const { hearing, speaking, hearingLanguage, localModel, provider, voice } = check
  const blocking: VoiceIssues['blocking'] = []
  if (hearing !== 'ready') blocking.push({ key: WHY[hearing], name: check.hearingService ?? '' })
  if (speaking !== 'ready') blocking.push({ key: 'setup.voiceSpeak' })
  const tuning: VoiceIssues['tuning'] = []
  if (locale === 'vi') {
    if (hearingLanguage === 'en') tuning.push({ key: 'setup.voiceLanguage' })
    if (localModel && WEAK_MODELS.includes(localModel)) {
      tuning.push({ key: 'setup.voiceModel', name: localModel })
    }
    if (provider === 'edge' && !voice?.startsWith('vi-')) tuning.push({ key: 'setup.voiceForeign' })
  }
  return { blocking, tuning }
}
