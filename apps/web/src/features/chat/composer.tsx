import { activeRun, type LocalFile, type Place, placeKey } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { MAX_MESSAGE_LENGTH } from '@simple/contracts/limits'
import { IconButton, toast } from '@simple/ui-web'
import {
  type ClipboardEvent,
  type KeyboardEvent,
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useMedia } from '../../lib/use-media'
import { BotCommandHint, botRequest } from '../bots/bot-command'
import { DraftStrip } from '../files/draft-strip'
import { useDraftFiles } from '../files/pick-files'
import { RecordingBar } from '../voice/recording-bar'
import { useRecorder } from '../voice/use-recorder'
import { usePane } from '../work/pane-context'
import { MentionMenu } from './mention-menu'
import { useMentions } from './mentions'
import { QuoteStrip } from './quote'
import { useStopRun } from './use-stop-run'

const MakeBotsDialog = lazy(async () => ({
  default: (await import('../bots/make-bots-dialog')).MakeBotsDialog,
}))

const FRAME = 'px-3 pt-2 pb-[calc(12px+env(safe-area-inset-bottom))]'

export function Composer({
  conversation,
  place,
  placeholder,
  quiet,
  busy,
  onStart,
}: {
  conversation: Conversation
  place: Place
  placeholder: string
  /** Không tự đưa con trỏ vào ô nhập lúc mới mở. */
  quiet?: boolean
  /** Đang gửi việc đầu tiên. */
  busy?: boolean
  /** Có khi đây là ô soạn thread mới: nơi gửi chưa tồn tại, nên bên ngoài lo việc gửi. */
  onStart?: (text: string, files: LocalFile[]) => void
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const key = placeKey(place)
  const text = useChat((state) => state.drafts[key] ?? '')
  const hasKeyboard = useMedia('(hover: hover) and (pointer: fine)')
  const input = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const draft = useDraftFiles(place)
  const recorder = useRecorder()
  const menuId = useId()
  const setText = (next: string) => engine.drafts.setText(key, next)
  const mentions = useMentions(conversation, text, input, setText)
  const tooLong = text.trim().length > MAX_MESSAGE_LENGTH
  const managesBots = useMe().permissions.includes('agents.manage')
  const [newBots, setNewBots] = useState<string>()
  // Chế độ làm việc: bot đang chạy mà chưa gõ gì thì nút gửi thành nút dừng.
  const { wide } = usePane()
  const stop = useStopRun()
  const run = useChat((state) =>
    wide && !onStart && !place.threadId
      ? activeRun(state.runs[place.conversationId], place.topicId)
      : undefined,
  )
  const working = run?.status === 'waiting' ? undefined : run
  const canSend = (text.trim() !== '' || draft.files.length > 0) && !tooLong && !busy

  // Đổi kênh thì đưa con trỏ vào ô nhập.
  useEffect(() => {
    if (hasKeyboard && !quiet) input.current?.focus()
  }, [key, hasKeyboard, quiet])
  // Vừa chọn tin để trả lời thì gõ được ngay, điện thoại cũng mở bàn phím.
  const quoteId = useChat((state) => state.quotes[key]?.id)
  useEffect(() => {
    if (quoteId) input.current?.focus()
  }, [quoteId])

  // Có đoạn vừa được chép vào thì đưa con trỏ tới cuối để gõ tiếp.
  const focus = useChat((state) => state.focus)
  useEffect(() => {
    if (focus?.key !== key || !input.current) return
    input.current.focus()
    input.current.setSelectionRange(input.current.value.length, input.current.value.length)
  }, [focus, key])

  const send = () => {
    if (!canSend) return
    const request = managesBots && draft.files.length === 0 ? botRequest(text) : null
    if (request !== null) {
      setNewBots(request)
      return setText('')
    }
    if (onStart) return onStart(text.trim(), draft.files)
    engine.typing.sent()
    engine.outbox.send(place, text.trim(), draft.files)
    draft.clear()
    setText('')
    input.current?.focus()
  }
  const record = async () => {
    try {
      await recorder.start()
    } catch {
      toast(t('voice.blocked'))
    }
  }
  const sendVoice = async () => {
    const voice = await recorder.finish()
    if (!voice) return
    const { blob, extension, duration } = voice
    const info = { name: `voice.${extension}`, width: null, height: null, duration }
    const file = engine.files.add(blob, info)
    if (onStart) onStart('', [file])
    else engine.outbox.send(place, '', [file])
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

  if (recorder.seconds !== null) {
    return (
      <div className={FRAME}>
        <div className="mx-auto max-w-205">
          <RecordingBar
            seconds={recorder.seconds}
            full={recorder.full}
            onCancel={recorder.cancel}
            onSend={() => void sendVoice()}
          />
        </div>
      </div>
    )
  }
  return (
    <div className={FRAME}>
      {newBots !== undefined && (
        <Suspense>
          <MakeBotsDialog request={newBots} onClose={() => setNewBots(undefined)} />
        </Suspense>
      )}
      <div className="mx-auto max-w-205">
        {tooLong && (
          <p role="alert" className="px-4 pb-1 text-sm text-danger">
            {t('chat.tooLong', { max: MAX_MESSAGE_LENGTH.toLocaleString() })}
          </p>
        )}
        <QuoteStrip draftKey={key} />
        <DraftStrip draft={draft} />
        <div className="pane glass relative flex items-end gap-1 rounded-[26px] border border-field-line p-1 focus-within:border-accent">
          {managesBots && (
            <BotCommandHint
              text={text}
              onPick={() => {
                setText('/bot ')
                input.current?.focus()
              }}
            />
          )}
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
              if (event.target.value.trim() && !onStart) engine.typing.announce(place)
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
          {working && !text && draft.files.length === 0 ? (
            <IconButton filled icon="stop" label={t('run.stop')} onClick={() => stop(working)} />
          ) : recorder.supported && !text && draft.files.length === 0 ? (
            <IconButton icon="mic" label={t('voice.record')} onClick={() => void record()} />
          ) : (
            <IconButton
              filled
              icon="send"
              label={t('chat.send')}
              disabled={!canSend}
              onClick={send}
            />
          )}
        </div>
      </div>
    </div>
  )
}
