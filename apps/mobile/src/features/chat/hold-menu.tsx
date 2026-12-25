import { api, hasReacted } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { createContext, useContext, useState } from 'react'
import { Modal, Pressable, Text, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeInDown, SlideInDown, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Press } from '../../ui/press'
import { type Action, ActionRow, Sheet } from '../../ui/sheet'
import { font, Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { useToggleReaction } from './reactions'

export interface Held {
  message: Message
  mine: boolean
  /** Tin nằm ở luồng chính thì mở được luồng trả lời riêng. */
  canThread: boolean
  /** Bong bóng nằm ở đâu trên màn hình. */
  frame: { x: number; y: number; width: number; height: number }
}

export interface Gestures {
  hold: (held: Held) => void
  reply: (message: Message) => void
}

const Context = createContext<Gestures | null>(null)
export const GesturesProvider = Context.Provider
export function useGestures() {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu GesturesProvider')
  return value
}

const CELL = 46
const PILL_HEIGHT = 56
const EDGE = 8

const useStyles = makeStyles((look) => ({
  back: { position: 'absolute', inset: 0, backgroundColor: look.overlay },
  pill: {
    position: 'absolute',
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    padding: 5,
    flexDirection: 'row',
    backgroundColor: look.surface,
    boxShadow: look.shadow,
  },
  cell: {
    width: CELL,
    height: CELL,
    borderRadius: CELL / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: look.selected },
  sheet: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    paddingTop: 8,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: look.surface,
  },
}))

function EmojiPill({ held, onPick }: { held: Held; onPick: () => void }) {
  const { t } = useLocale()
  const me = useMe()
  const look = useLook()
  const styles = useStyles()
  const toggle = useToggleReaction()
  const { width } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const { frame, message, mine } = held
  const size = REACTIONS.length * CELL + 10
  const wanted = mine ? frame.x + frame.width - size : frame.x
  const place = {
    top: Math.max(top + EDGE, frame.y - PILL_HEIGHT - EDGE),
    left: Math.max(EDGE, Math.min(wanted, width - size - EDGE)),
  }
  return (
    <Animated.View
      entering={ZoomIn.springify().damping(16).stiffness(260)}
      style={[styles.pill, place]}
    >
      {REACTIONS.map((emoji, index) => (
        <Animated.View key={emoji} entering={FadeInDown.delay(index * 18).duration(140)}>
          <Press
            round
            accessibilityLabel={t(`reaction.${emoji}`)}
            onPress={() => {
              onPick()
              toggle(message, emoji)
            }}
            style={[styles.cell, hasReacted(message.reactions ?? [], emoji, me.id) && styles.on]}
          >
            <Text allowFontScaling={false} style={font(look, 26, 400, 1.3)}>
              {emoji}
            </Text>
          </Press>
        </Animated.View>
      ))}
    </Animated.View>
  )
}

function useActions(held: Held, close: () => void, select: () => void): Action[] {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const { reply } = useGestures()
  const { message, canThread } = held
  const { id, conversationId, text } = message
  const pin = useChat((state) =>
    state.board[conversationId]?.find((item) => item.message?.id === id),
  )
  const translated = useChat((state) => state.translations[`${id}:${locale}`] !== undefined)
  const canWrite = me.permissions.includes('chat.write')
  const then = (task: () => unknown) => () => {
    close()
    void act(task)
  }
  const actions: (Action | false)[] = [
    canWrite && { icon: 'reply', label: t('message.reply'), onPress: then(() => reply(message)) },
    canThread && {
      icon: 'thread',
      label: t('message.inThread'),
      onPress: then(() => go.thread(conversationId, id)),
    },
    text !== '' && {
      icon: 'copy',
      label: t('message.copy'),
      onPress: then(async () => {
        await Clipboard.setStringAsync(text)
        toast(t('message.copied'))
      }),
    },
    text !== '' && { icon: 'text', label: t('message.select'), onPress: select },
    canWrite && {
      icon: 'pin',
      label: t(pin ? 'board.unpin' : 'board.pin'),
      onPress: then(() =>
        pin
          ? api.removeFromBoard(pin.id)
          : api.addToBoard(conversationId, { kind: 'pin', messageId: id }),
      ),
    },
    text !== '' && {
      icon: 'translate',
      label: t(translated ? 'translate.hide' : 'translate.one'),
      onPress: then(() =>
        translated
          ? engine.translator.hide(id, locale)
          : engine.translator.translate(message, locale),
      ),
    },
  ]
  return actions.filter((action) => action !== false)
}

/** Giữ vào một tin: cảm xúc hiện ngay cạnh tin, các việc khác nằm dưới đáy, vừa tầm ngón cái. */
export function HoldMenu({ held, onClose }: { held: Held; onClose: () => void }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const canWrite = useMe().permissions.includes('chat.write')
  const [selecting, setSelecting] = useState(false)
  const actions = useActions(held, onClose, () => setSelecting(true))
  if (selecting) {
    return (
      <Sheet onClose={onClose}>
        <Txt selectable style={{ paddingHorizontal: 22, paddingVertical: 12 }}>
          {held.message.text}
        </Txt>
      </Sheet>
    )
  }
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(120)} style={styles.back}>
        <Pressable style={{ flex: 1 }} accessibilityLabel={t('common.close')} onPress={onClose} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.duration(200)}
        style={[styles.sheet, { paddingBottom: bottom + 8 }]}
      >
        {actions.map((action) => (
          <ActionRow key={action.label} {...action} />
        ))}
      </Animated.View>
      {canWrite && <EmojiPill held={held} onPick={onClose} />}
    </Modal>
  )
}

export const buzz = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
