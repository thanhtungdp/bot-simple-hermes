import { MAX_MESSAGE_LENGTH } from '@simple/contracts/limits'
import { IconButton } from '@simple/ui-web'
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMedia } from '../../lib/use-media'

export function Composer({ conversationId, name }: { conversationId: string; name: string }) {
  const { t } = useLocale()
  const engine = useEngine()
  const text = useChat((state) => state.drafts[conversationId] ?? '')
  const hasKeyboard = useMedia('(hover: hover) and (pointer: fine)')
  const input = useRef<HTMLTextAreaElement>(null)
  const tooLong = text.trim().length > MAX_MESSAGE_LENGTH
  const canSend = text.trim() !== '' && !tooLong

  // Đổi kênh thì đưa con trỏ vào ô nhập.
  useEffect(() => {
    if (hasKeyboard) input.current?.focus()
  }, [conversationId, hasKeyboard])

  const send = () => {
    if (!canSend) return
    engine.send(conversationId, text.trim())
    engine.setDraft(conversationId, '')
    input.current?.focus()
  }
  /** Bộ gõ tiếng Việt dùng Enter để chốt chữ, nên bỏ qua khi đang ghép chữ. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    if (!hasKeyboard) return
    event.preventDefault()
    send()
  }

  return (
    <div className="px-3 pt-2 pb-[calc(12px+env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-205">
        {tooLong && (
          <p role="alert" className="px-4 pb-1 text-sm text-danger">
            {t('chat.tooLong', { max: MAX_MESSAGE_LENGTH.toLocaleString() })}
          </p>
        )}
        <div className="flex items-end gap-1 rounded-[26px] border border-field-line bg-surface p-1 pl-4 focus-within:border-accent">
          <textarea
            ref={input}
            rows={1}
            value={text}
            onChange={(event) => engine.setDraft(conversationId, event.target.value)}
            onKeyDown={onKeyDown}
            aria-label={t('chat.messageLabel')}
            placeholder={t('chat.placeholder', { name })}
            className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base outline-none placeholder:truncate"
          />
          <IconButton
            filled
            icon="send"
            label={t('chat.send')}
            disabled={!canSend}
            onClick={send}
          />
        </div>
      </div>
    </div>
  )
}
