import { clock } from '@simple/chat-core'
import { MAX_VOICE_SECONDS } from '@simple/contracts/limits'
import { cx, IconButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'

/** Thay cho ô nhập trong lúc đang thu. */
export function RecordingBar(props: {
  seconds: number
  full: boolean
  onCancel: () => void
  onSend: () => void
}) {
  const { t } = useLocale()
  const { seconds, full } = props
  return (
    <div className="pane glass flex items-center gap-2 rounded-[26px] border border-accent p-1">
      <IconButton icon="close" label={t('voice.cancel')} onClick={props.onCancel} />
      <span
        aria-hidden="true"
        className={cx('size-3 shrink-0 rounded-full bg-danger', !full && 'animate-pulse')}
      />
      <span role="status" className="min-w-0 flex-1 truncate font-semibold">
        {full ? t('voice.full', { count: MAX_VOICE_SECONDS / 60 }) : t('voice.recording')}
      </span>
      <span role="timer" className="px-1 tabular-nums">
        {clock(seconds)}
      </span>
      <IconButton filled icon="send" label={t('chat.send')} onClick={props.onSend} />
    </div>
  )
}
