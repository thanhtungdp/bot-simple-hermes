import type { Conversation } from '@simple/contracts'
import { MAX_MESSAGE_LENGTH } from '@simple/contracts/limits'
import { IconButton } from '@simple/ui-web'
import { type ClipboardEvent, type KeyboardEvent, useEffect, useId, useRef } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMedia } from '../../lib/use-media'
import { placeKey } from '../../store/chat-store'
import { DraftStrip } from '../files/draft-strip'
import { useDraftFiles } from '../files/pick-files'
import { MentionMenu } from './mention-menu'
import { useMentions } from './mentions'

export function Composer({
  conversation,
  threadId = null,
  placeholder,
}: {
  conversation: Conversation
  threadId?: string | null
  placeholder: string
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const place = { conversationId: conversation.id, threadId }
  const key = placeKey(place)
  const text = useChat((state) => state.drafts[key] ?? '')
  const hasKeyboard = useMedia('(hover: hover) and (pointer: fine)')
  const input = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const draft = useDraftFiles(place)
  const menuId = useId()
  const setText = (next: string) => engine.setDraft(key, next)
  const mentions = useMentions(conversation, text, input, setText)
  const tooLong = text.trim().length > MAX_MESSAGE_LENGTH
  const canSend = (text.trim() !== '' || draft.files.length > 0) && !tooLong

  // Đổi kênh thì đưa con trỏ vào ô nhập.
  useEffect(() => {
    if (hasKeyboard) input.current?.focus()
  }, [key, hasKeyboard])

  const send = () => {
    if (!canSend) return
    engine.send(place, text.trim(), draft.files)
    draft.clear()
    setText('')
    input.current?.focus()
  }
  /** Bộ gõ tiếng Việt dùng Enter để chốt chữ, nên bỏ qua khi đang ghép chữ. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    if (!event.shiftKey && mentions.onKey(event.key)) return event.preventDefault()
    if (event.key !== 'Enter' || event.shiftKey) return
    if (!hasKeyboard) return
    event.preventDefault()
    send()
  }

  const onPaste = (event: ClipboardEvent) => {
    // Chép từ Excel, Word thì trình duyệt kèm cả ảnh chụp, nhưng người dùng muốn dán chữ.
    if (event.clipboardData.types.includes('text/plain')) return
    if (event.clipboardData.files.length === 0) return
    event.preventDefault()
    void draft.add(event.clipboardData.files)
  }

  return (
    <div className="px-3 pt-2 pb-[calc(12px+env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-205">
        {tooLong && (
          <p role="alert" className="px-4 pb-1 text-sm text-danger">
            {t('chat.tooLong', { max: MAX_MESSAGE_LENGTH.toLocaleString() })}
          </p>
        )}
        <DraftStrip draft={draft} />
        <div className="pane relative flex items-end gap-1 rounded-[26px] border border-field-line p-1 focus-within:border-accent">
          <MentionMenu
            id={menuId}
            conversation={conversation}
            options={mentions.options}
            active={mentions.active}
            onPick={mentions.pick}
          />
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              void draft.add(Array.from(event.target.files ?? []))
              // Để chọn lại đúng file vừa bỏ vẫn được tính là một thay đổi.
              event.target.value = ''
            }}
          />
          <IconButton
            icon="attach"
            label={t('files.attach')}
            onClick={() => picker.current?.click()}
          />
          <textarea
            ref={input}
            rows={1}
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              mentions.track()
            }}
            onSelect={mentions.track}
            aria-controls={menuId}
            aria-activedescendant={
              mentions.options.length > 0 ? `${menuId}-${mentions.active}` : undefined
            }
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            aria-label={t('chat.messageLabel')}
            placeholder={placeholder}
            className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[max(16px,var(--s-text-size))] leading-normal outline-none placeholder:truncate"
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
