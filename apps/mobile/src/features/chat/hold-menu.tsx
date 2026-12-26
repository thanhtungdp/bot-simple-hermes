import { api, hasReacted } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import { plainText } from '@simple/i18n'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { createContext, useContext } from 'react'
import { Text, View } from 'react-native'
import { create } from 'zustand'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { type HoldAction, HoldSheet } from '../../ui/hold-sheet'
import { Press } from '../../ui/press'
import { SelectableText } from '../../ui/selectable-text'
import { Sheet } from '../../ui/sheet'
import { font } from '../../ui/text'
import { toast } from '../../ui/toast'
import { useToggleReaction } from './reactions'

interface Held {
  message: Message
  /** Tin nằm ở luồng chính thì mở được luồng trả lời riêng. */
  canThread: boolean
  reply: (message: Message) => void
}

/** Tin đang được giữ. Bảng của nó nằm ngoài khung chat, nên mở bảng không vẽ lại danh sách tin. */
export const useHeld = create<{ held?: Held | undefined; selecting?: string | undefined }>(
  () => ({}),
)
const release = () => useHeld.setState({ held: undefined })
/** Bảng giữ tin biến mất trước khi làm việc, nên chữ đang chọn phải nằm ngoài bảng đó. */
const select = (selecting?: string) => useHeld.setState({ selecting })

const Context = createContext<{ reply: Held['reply'] } | null>(null)
export const GesturesProvider = Context.Provider
export function useGestures() {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu GesturesProvider')
  return value
}

const CELL = 50

const useStyles = makeStyles((look) => ({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    maxWidth: 360,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  cell: {
    width: CELL,
    height: CELL,
    borderRadius: CELL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
  on: { backgroundColor: look.selected, borderWidth: 2, borderColor: look.accent },
}))

function EmojiRow({ message, close }: { message: Message; close: (then: () => void) => void }) {
  const { t } = useLocale()
  const me = useMe()
  const look = useLook()
  const styles = useStyles()
  const toggle = useToggleReaction()
  return (
    <View style={styles.row}>
      {REACTIONS.map((emoji) => {
        const on = hasReacted(message.reactions ?? [], emoji, me.id)
        return (
          <Press
            key={emoji}
            accessibilityLabel={t(`reaction.${emoji}`)}
            accessibilityState={{ selected: on }}
            onPress={() => close(() => toggle(message, emoji))}
            style={[styles.cell, on && styles.on]}
          >
            <Text allowFontScaling={false} style={font(look, 25, 400, 1.3)}>
              {emoji}
            </Text>
          </Press>
        )
      })}
    </View>
  )
}

function useActions({ message, canThread, reply }: Held): HoldAction[] {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const { id, conversationId, text } = message
  const pin = useChat((state) =>
    state.board[conversationId]?.find((item) => item.message?.id === id),
  )
  const translated = useChat((state) => state.translations[`${id}:${locale}`] !== undefined)
  // Bình luận của một dòng dữ liệu: không có luồng riêng và không có thanh ghim.
  const aside = useChat((state) => state.rooms[conversationId] !== undefined)
  const canWrite = me.permissions.includes('chat.write')
  const run = (task: () => unknown) => () => void act(async () => task())
  const actions: (HoldAction | false)[] = [
    canWrite && { icon: 'reply', label: t('message.reply'), onPress: run(() => reply(message)) },
    canThread &&
      !aside && {
        icon: 'thread',
        label: t('message.inThread'),
        onPress: run(() => go.thread(conversationId, id)),
      },
    text !== '' && {
      icon: 'copy',
      label: t('message.copy'),
      onPress: run(async () => {
        await Clipboard.setStringAsync(text)
        toast(t('message.copied'))
      }),
    },
    text !== '' && {
      icon: 'text',
      label: t('message.select'),
      onPress: () => select(plainText(text)),
    },
    canWrite &&
      !aside && {
        icon: 'pin',
        label: t(pin ? 'board.unpin' : 'board.pin'),
        onPress: run(async () => {
          if (pin) await api.removeFromBoard(pin.id)
          else await api.addToBoard(conversationId, { kind: 'pin', messageId: id })
          toast(t(pin ? 'board.unpinned' : 'board.pinned'))
        }),
      },
    text !== '' && {
      icon: 'translate',
      label: t(translated ? 'translate.hide' : 'translate.one'),
      onPress: run(() =>
        translated
          ? engine.translator.hide(id, locale)
          : engine.translator.translate(message, locale),
      ),
    },
  ]
  return actions.filter((action) => action !== false)
}

function Menu({ held }: { held: Held }) {
  const { t } = useLocale()
  const canWrite = useMe().permissions.includes('chat.write')
  const actions = useActions(held)
  return (
    <HoldSheet
      label={t('message.actions')}
      actions={actions}
      onClose={release}
      top={(close) => canWrite && <EmojiRow message={held.message} close={close} />}
    />
  )
}

/** Giữ vào một tin: cảm xúc và các việc hay làm nằm cùng một bảng dưới đáy, vừa tầm ngón cái. */
export function HoldMenu() {
  const { t } = useLocale()
  const { held, selecting } = useHeld()
  return (
    <>
      {held && <Menu key={held.message.id} held={held} />}
      {selecting && (
        <Sheet title={t('message.select')} onClose={() => select()}>
          <SelectableText text={selecting} />
        </Sheet>
      )}
    </>
  )
}

export const buzz = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
