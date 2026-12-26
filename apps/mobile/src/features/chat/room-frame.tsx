import { useKeyboardChatComposerInset } from '@legendapp/list/keyboard'
import type { LegendListRef } from '@legendapp/list/react-native'
import { type Place, placeKey, quoteOf, topicSide } from '@simple/chat-core'
import type { Conversation, Message } from '@simple/contracts'
import { type ComponentRef, type ReactNode, useMemo, useRef, useState } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, ThemeProvider, useLook } from '../../state/theme'
import { Capsule, FLOAT_GAP, TopFade, useFloatHeight } from '../../ui/float'
import { Txt } from '../../ui/text'
import { ChatWall } from '../../ui/wall'
import { PinnedBar } from '../room/pinned-bar'
import { Composer } from './composer'
import { GesturesProvider } from './hold-menu'
import { type Jump, MessageList } from './message-list'

const COMPOSER_HEIGHT = 64

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
  body: { flex: 1, flexDirection: 'row' },
  over: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  link: { minHeight: 32, alignSelf: 'center', paddingHorizontal: 14, marginBottom: FLOAT_GAP },
  locked: { padding: 16, textAlign: 'center' },
}))

/** Phần chung của khung chat và luồng trả lời: đầu trang, danh sách tin, ô nhập bám bàn phím. */
export function RoomFrame(props: {
  conversation: Conversation
  place: Place
  header: ReactNode
  /** Thanh topic, nằm bên trái hoặc phía trên danh sách tin. */
  rail?: ReactNode
  jump: Jump | undefined
  empty?: ReactNode
  /** Không cho nhắn, kèm lý do. */
  locked?: string | undefined
}) {
  return (
    <ThemeProvider wallpaper={props.conversation.wallpaper}>
      <Frame {...props} />
    </ThemeProvider>
  )
}

function Frame(props: Parameters<typeof RoomFrame>[0]) {
  const { conversation, place, header, locked } = props
  const { t } = useLocale()
  const engine = useEngine()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const link = useChat((state) => state.link)
  const top = useStore(topicSide, (state) => state.top)
  const list = useRef<LegendListRef>(null)
  const composer = useRef<ComponentRef<typeof View>>(null)
  const [height, setHeight] = useState(COMPOSER_HEIGHT + bottom)
  const { contentInsetEndAdjustment, onComposerLayout } = useKeyboardChatComposerInset(
    list,
    composer,
    COMPOSER_HEIGHT + bottom,
  )
  // Đầu trang nổi trên danh sách. Đo thật để biết tin đầu tiên và thanh topic bắt đầu từ đâu.
  const { sky } = useLook()
  const [head, setHead] = useState(useFloatHeight())
  const [pinned, setPinned] = useState(0)
  const key = placeKey(place)
  const gestures = useMemo(
    () => ({
      reply: (message: Message) => {
        engine.drafts.setQuote(key, quoteOf(message))
        engine.store.setState({ focus: { key } })
      },
    }),
    [engine, key],
  )
  const onLayout = (event: LayoutChangeEvent) => {
    onComposerLayout(event)
    setHeight(event.nativeEvent.layout.height)
  }
  return (
    <GesturesProvider value={gestures}>
      <ChatWall>
        <View style={styles.body}>
          {!top && props.rail && <View style={{ paddingTop: head }}>{props.rail}</View>}
          <View style={styles.fill}>
            <MessageList
              key={key}
              conversation={conversation}
              place={place}
              jump={props.jump}
              empty={props.empty}
              list={list}
              inset={contentInsetEndAdjustment}
              head={head + pinned}
              composer={height}
              bottom={bottom}
            />
            {!place.threadId && (
              <View
                style={[styles.over, { top: head }]}
                onLayout={({ nativeEvent }) => setPinned(nativeEvent.layout.height)}
              >
                <PinnedBar conversationId={conversation.id} />
              </View>
            )}
            <KeyboardStickyView offset={{ closed: 0, opened: bottom }} style={styles.bottom}>
              <View ref={composer} onLayout={onLayout} style={{ paddingBottom: bottom }}>
                {locked ? (
                  <Txt tone="muted" style={styles.locked}>
                    {locked}
                  </Txt>
                ) : (
                  <Composer key={key} conversation={conversation} place={place} />
                )}
              </View>
            </KeyboardStickyView>
          </View>
        </View>
        <TopFade color={sky} height={head + pinned + 10} />
        <View
          style={styles.over}
          onLayout={({ nativeEvent }) => setHead(nativeEvent.layout.height)}
        >
          {header}
          {top && props.rail}
          {link === 'offline' && (
            <Capsule style={styles.link}>
              <Txt size={13} accessibilityLiveRegion="polite">
                {t('network.offline')}
              </Txt>
            </Capsule>
          )}
        </View>
      </ChatWall>
    </GesturesProvider>
  )
}
