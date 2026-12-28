import type { LegendListRef } from '@legendapp/list/react-native'
import { type Place, placeKey, quoteOf, topicSide } from '@simple/chat-core'
import type { Conversation, Message } from '@simple/contracts'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, Paper, ThemeProvider, useLook } from '../../state/theme'
import { Capsule, FLOAT_GAP, TopFade, useFloatHeight } from '../../ui/float'
import { Txt } from '../../ui/text'
import { ChatWall } from '../../ui/wall'
import { PinPanel } from '../room/pin-panel'
import { PinnedBar } from '../room/pinned-bar'
import { useWorkRoom } from '../work/use-work'
import { Composer } from './composer'
import { GesturesProvider } from './hold-menu'
import { type Jump, MessageList } from './message-list'

/** Ô nhập một dòng. Đoán đúng thì mở phòng không phải dàn lại. */
const COMPOSER_HEIGHT = 66

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
  body: { flex: 1, flexDirection: 'row' },
  over: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  // Phủ cả khung để bảng gọi tên nổi được trên tin nhắn mà vẫn nhận chạm.
  bottom: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', pointerEvents: 'box-none' },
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
  placeholder?: string
}) {
  // Luồng trả lời vẫn là bong bóng, vì ở đó người và bot xen kẽ từng câu ngắn.
  const { topicId, threadId } = props.place
  const work = useWorkRoom(props.conversation, topicId) && !threadId
  return (
    <ThemeProvider wallpaper={props.conversation.wallpaper}>
      <Paper when={work}>
        <Frame {...props} />
      </Paper>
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
  const [height, setHeight] = useState(COMPOSER_HEIGHT + bottom)
  // Đầu trang nổi trên danh sách. Đo thật để biết tin đầu tiên và thanh topic bắt đầu từ đâu.
  const { sky } = useLook()
  const [head, setHead] = useState(useFloatHeight())
  /** Danh sách ghim mở ra đúng chỗ thanh ghim đang nằm. */
  const barTop = useRef(0)
  const [pinsTop, setPinsTop] = useState<number>()
  const closePins = useCallback(() => setPinsTop(undefined), [])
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
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => setHeight(nativeEvent.layout.height)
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
              head={head}
              composer={height}
              bottom={bottom}
            />
            <KeyboardStickyView offset={{ closed: 0, opened: bottom }} style={styles.bottom}>
              {locked ? (
                <View onLayout={onLayout} style={{ paddingBottom: bottom }}>
                  <Txt tone="muted" style={styles.locked}>
                    {locked}
                  </Txt>
                </View>
              ) : (
                <Composer
                  key={key}
                  conversation={conversation}
                  place={place}
                  bottom={bottom}
                  placeholder={props.placeholder}
                  onLayout={onLayout}
                />
              )}
            </KeyboardStickyView>
          </View>
        </View>
        <TopFade color={sky} height={head + 10} />
        <View
          style={styles.over}
          onLayout={({ nativeEvent }) => setHead(nativeEvent.layout.height)}
        >
          {header}
          {top && props.rail}
          {!place.threadId && !conversation.record && (
            <PinnedBar
              conversationId={conversation.id}
              onLayout={({ nativeEvent }) => {
                barTop.current = nativeEvent.layout.y
              }}
              onExpand={() => setPinsTop(barTop.current)}
            />
          )}
          {link === 'offline' && (
            <Capsule style={styles.link}>
              <Txt size={13} accessibilityLiveRegion="polite">
                {t('network.offline')}
              </Txt>
            </Capsule>
          )}
        </View>
        {pinsTop !== undefined && (
          <PinPanel conversationId={conversation.id} top={pinsTop} onClose={closePins} />
        )}
      </ChatWall>
    </GesturesProvider>
  )
}
