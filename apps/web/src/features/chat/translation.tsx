import type { Message } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useEffect } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { describeError } from '../../lib/describe-error'

/** Bản dịch nằm ngay dưới lời gốc. Khi cuộc trò chuyện bật dịch thì tự dịch tin đang hiện. */
export function Translation({ message }: { message: Message }) {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const text = useChat((state) => state.translations[`${message.id}:${locale}`])
  const auto = useChat((state) => state.autoTranslate.includes(message.conversationId))
  const wanted = auto && message.sender.id !== me.id && engine.translator.needs(message, locale)

  useEffect(() => {
    if (!wanted) return
    engine.translator.translate(message, locale).catch((error) => {
      // Một tin hỏng thì các tin sau cũng hỏng, nên tắt luôn và nói lý do một lần.
      if (!engine.store.getState().autoTranslate.includes(message.conversationId)) return
      engine.translator.setAuto(message.conversationId, false)
      toast(describeError(t, error))
    })
  }, [wanted, engine, message, locale, t])

  if (text === undefined || text === message.text) return null
  return (
    <p className="mt-1.5 border-t border-line pt-1.5 whitespace-pre-wrap" aria-live="polite">
      <span className="block text-[0.8em] opacity-70">
        {t(text === null ? 'translate.busy' : 'translate.done')}
      </span>
      {text}
    </p>
  )
}
