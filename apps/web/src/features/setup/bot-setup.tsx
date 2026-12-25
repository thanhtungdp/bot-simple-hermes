import { api } from '@simple/chat-core'
import type { ScreenStatus, VoiceCheck } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import { Icon, type IconName } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { ScreenSetupDialog, VoiceSetupDialog } from './setup-dialogs'
import { voiceIssues } from './voice-issues'

type Kind = 'screen' | 'voice'

/** Gợi ý trong bảng thông tin bot, chỉ hiện với người cài được và chỉ khi còn thiếu. */
export function BotSetup({ agentId }: { agentId: string }) {
  const allowed = useMe().permissions.includes('agents.manage')
  return allowed ? <Suggestions agentId={agentId} /> : null
}

function Suggestions({ agentId }: { agentId: string }) {
  const { t, locale } = useLocale()
  const [screen, setScreen] = useState<ScreenStatus>()
  const [voice, setVoice] = useState<VoiceCheck>()
  const [open, setOpen] = useState<Kind>()
  useEffect(() => {
    if (open) return
    let left = false
    // Hermes không trả lời thì thôi gợi ý, chỗ khác đã báo lỗi kết nối.
    api.screen.status(agentId).then(
      (next) => left || setScreen(next),
      () => {},
    )
    api.botVoice(agentId).then(
      (next) => left || setVoice(next),
      () => {},
    )
    return () => {
      left = true
    }
  }, [agentId, open])

  const rows: { kind: Kind; icon: IconName; title: MessageKey; hint: MessageKey }[] = []
  const { blocking, tuning } = voice ? voiceIssues(voice, locale) : { blocking: [], tuning: [] }
  if (blocking.length > 0) {
    rows.push({ kind: 'voice', icon: 'phone', title: 'setup.voice', hint: 'setup.voiceRow' })
  } else if (tuning.length > 0) {
    rows.push({ kind: 'voice', icon: 'mic', title: 'setup.voiceTune', hint: 'setup.voiceTuneRow' })
  }
  if (screen && !screen.installed && screen.setup !== 'unsupported') {
    rows.push({ kind: 'screen', icon: 'screen', title: 'setup.screen', hint: 'setup.screenRow' })
  }
  const close = () => setOpen(undefined)
  return (
    <>
      {rows.length > 0 && (
        <section className="border-t border-line px-2 py-3">
          <h3 className="font-semibold">{t('setup.title')}</h3>
          <ul className="mt-1 flex flex-col">
            {rows.map(({ kind, icon, title, hint }) => (
              <li key={kind}>
                <button
                  type="button"
                  onClick={() => setOpen(kind)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl py-2 text-left hover:bg-hover"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-accent">
                    <Icon name={icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-accent">{t(title)}</span>
                    <span className="block text-[13px] text-muted">{t(hint)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {open === 'screen' && <ScreenSetupDialog agentId={agentId} onClose={close} />}
      {open === 'voice' && (
        <VoiceSetupDialog agentId={agentId} tune={blocking.length === 0} onClose={close} />
      )}
    </>
  )
}
