import { activeRun, api, type LocalFile, type Place, placeKey } from '@simple/chat-core'
import type { Conversation, Mentionable } from '@simple/contracts'
import { MAX_MESSAGE_LENGTH } from '@simple/contracts/limits'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { type LayoutChangeEvent, TextInput, View } from 'react-native'
import Animated, { LayoutAnimationConfig, ZoomIn } from 'react-native-reanimated'
import { useAct } from '../../lib/act'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { ActionRow, Sheet } from '../../ui/sheet'
import { font, MAX_SCALE, Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { DraftStrip } from '../files/draft-strip'
import { useDraftFiles } from '../files/use-draft-files'
import { mayRecord, RecordingBar, type Voice } from '../voice/recording-bar'
import { MentionMenu, useMentions } from './mentions'
import { QuoteStrip } from './quote'
import { useRefit } from './use-refit'

const useStyles = makeStyles((look) => ({
  frame: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 8,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 3,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: look.fieldLine,
    backgroundColor: look.surface,
  },
  input: { flex: 1, maxHeight: 148, minHeight: 44, paddingVertical: 10, color: look.ink },
}))

interface Forced {
  text: string
  selection?: { start: number; end: number }
}

/**
 * Ô nhập do điện thoại tự giữ chữ, app chỉ nghe theo. Ép chữ từ app xuống sau mỗi phím làm bộ gõ
 * tiếng Việt nhảy dấu, nên `forced` chỉ có trong lúc app thật sự muốn đổi chữ.
 */
export function Composer({
  conversation,
  place,
  bottom,
  placeholder,
  busy,
  onStart,
  onLayout,
}: {
  conversation: Conversation
  place: Place
  /** Khoảng chừa cho mép dưới của máy. */
  bottom: number
  /** Lời mời gõ riêng của nơi này. */
  placeholder?: string | undefined
  /** Đang gửi việc đầu tiên của thread mới. */
  busy?: boolean
  /** Có khi đây là ô soạn thread mới: nơi gửi chưa tồn tại, nên bên ngoài lo việc gửi. */
  onStart?: (text: string, files: LocalFile[]) => void
  /** Chiều cao mà danh sách tin phải chừa. Bảng gọi tên nổi bên trên nên không tính vào. */
  onLayout: (event: LayoutChangeEvent) => void
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const act = useAct()
  const look = useLook()
  const styles = useStyles()
  const key = placeKey(place)
  const text = useChat((state) => state.drafts[key] ?? '')
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  /** Chữ app đặt vào ô lần gần nhất. Đổi sang chữ khác là điện thoại chép đè lên chữ đang gõ. */
  const [base, setBase] = useState(text)
  const typed = useRef(text)
  const [forced, setForced] = useState<Forced>()
  const [caret, setCaret] = useState(text.length)
  const refit = useRefit(forced)
  const draft = useDraftFiles(place)
  const [picking, setPicking] = useState(false)
  const [recording, setRecording] = useState(false)
  const mentions = useMentions(conversation, text, caret)
  const tooLong = text.trim().length > MAX_MESSAGE_LENGTH
  const canSend = (text.trim() !== '' || draft.files.length > 0) && !tooLong && !busy

  const writing = text !== '' || draft.files.length > 0
  // Chế độ làm việc: bot đang chạy mà chưa gõ gì thì nút gửi thành nút dừng.
  const run = useChat((state) =>
    look.paper && !onStart ? activeRun(state.runs[place.conversationId], place.topicId) : undefined,
  )
  const running = run && run.status !== 'waiting' ? run : undefined

  const put = (next: Forced) => {
    typed.current = next.text
    setForced(next)
    setBase(next.text)
    setCaret(next.selection?.start ?? next.text.length)
    engine.drafts.setText(key, next.text)
  }
  // Chỗ khác vừa chép thêm chữ vào ô này.
  useEffect(() => {
    if (text === typed.current) return
    typed.current = text
    setForced({ text })
    setBase(text)
    setCaret(text.length)
  }, [text])
  const focus = useChat((state) => state.focus)
  const seen = useRef(focus)
  useEffect(() => {
    if (focus === seen.current) return
    seen.current = focus
    // Bảng thao tác đang đóng lại, chờ nó xong thì bàn phím mới chịu mở.
    if (focus?.key === key) setTimeout(() => input.current?.focus(), 60)
  }, [focus, key])

  const send = () => {
    if (!canSend) return
    if (onStart) return onStart(text.trim(), draft.files)
    engine.typing.sent()
    engine.outbox.send(place, text.trim(), draft.files)
    draft.clear()
    put({ text: '' })
  }
  const pick = (target: Mentionable) => {
    const next = mentions.put(target)
    put({ text: next.text, selection: { start: next.caret, end: next.caret } })
  }
  const attach = (choose: () => Promise<unknown>) => () => {
    setPicking(false)
    void act(choose)
  }
  const sendVoice = ({ file, name, duration }: Voice) => {
    setRecording(false)
    const voice = engine.files.add(file, { name, width: null, height: null, duration })
    if (onStart) onStart('', [voice])
    else engine.outbox.send(place, '', [voice])
  }
  const record = async () => {
    if (await mayRecord()) setRecording(true)
    else toast(t('voice.allow'))
  }

  if (recording) {
    return (
      <View onLayout={onLayout} style={{ paddingBottom: bottom }}>
        <View style={styles.frame}>
          <RecordingBar onCancel={() => setRecording(false)} onSend={sendVoice} />
        </View>
      </View>
    )
  }
  return (
    <>
      <MentionMenu conversation={conversation} options={mentions.options} onPick={pick} />
      <View onLayout={onLayout} style={{ paddingBottom: bottom }}>
        <View style={styles.frame}>
          {tooLong && (
            <Txt size={14} tone="danger" accessibilityRole="alert">
              {t('chat.tooLong', { max: MAX_MESSAGE_LENGTH.toLocaleString() })}
            </Txt>
          )}
          <QuoteStrip draftKey={key} />
          <DraftStrip draft={draft} />
          <View style={styles.box}>
            <IconButton icon="attach" label={t('files.attach')} onPress={() => setPicking(true)} />
            <TextInput
              ref={input}
              multiline
              defaultValue={base}
              {...(forced && { value: forced.text, selection: forced.selection })}
              onChangeText={(next) => {
                typed.current = next
                if (forced) setForced(undefined)
                engine.drafts.setText(key, next)
                if (next.trim() && !onStart) engine.typing.announce(place)
              }}
              onSelectionChange={({ nativeEvent }) => setCaret(nativeEvent.selection.end)}
              accessibilityLabel={t('chat.messageLabel')}
              placeholder={
                placeholder ??
                t(conversation.kind === 'channel' ? 'composer.groupHint' : 'composer.hint')
              }
              placeholderTextColor={look.muted}
              selectionColor={look.accent}
              maxFontSizeMultiplier={MAX_SCALE}
              textAlignVertical="center"
              style={[font(look, Math.max(16, look.reading.size), 400, 1.35), styles.input, refit]}
            />
            <LayoutAnimationConfig skipEntering>
              <Animated.View
                key={writing ? 'send' : running ? 'stop' : 'mic'}
                entering={ZoomIn.duration(150)}
              >
                {writing ? (
                  <IconButton
                    filled
                    icon="send"
                    label={t('chat.send')}
                    disabled={!canSend}
                    onPress={send}
                  />
                ) : running ? (
                  <IconButton
                    filled
                    icon="stop"
                    label={t('run.stop')}
                    onPress={() =>
                      act(async () => engine.receiveRun(await api.stopRun(running.id)))
                    }
                  />
                ) : (
                  <IconButton
                    icon="mic"
                    label={t('voice.record')}
                    disabled={busy}
                    onPress={record}
                  />
                )}
              </Animated.View>
            </LayoutAnimationConfig>
          </View>
          {picking && (
            <Sheet onClose={() => setPicking(false)}>
              <ActionRow icon="image" label={t('files.photos')} onPress={attach(draft.photos)} />
              <ActionRow icon="camera" label={t('files.camera')} onPress={attach(draft.camera)} />
              <ActionRow
                icon="file"
                label={t('files.document')}
                onPress={attach(draft.documents)}
              />
            </Sheet>
          )}
        </View>
      </View>
    </>
  )
}
