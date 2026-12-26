import { LegendList, type LegendListRef } from '@legendapp/list/react-native'
import { covers, type Place, placeKey, type TimelineItem } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { KeyboardAvoidingView, KeyboardStickyView } from 'react-native-keyboard-controller'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { useKeyboardHeight } from '../../lib/use-keyboard-height'
import { useSettled } from '../../lib/use-settled'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Txt } from '../../ui/text'
import { Arrive, useArrivals } from './arrive'
import { DayFloat, type DayHandle } from './day-float'
import { TimelineRow } from './timeline-row'
import { useItems } from './use-items'

/** Ít hơn mức này thì màn hình chưa đầy, không cuộn được để tải thêm. */
const MIN_ROWS = 25
const FLASH_MS = 1_800
/** Vẽ sẵn chừng này điểm ngoài màn hình để cuộn nhanh vẫn thấy tin. */
const AHEAD = 500
/** Lúc trang đang trượt vào chỉ vẽ phần nhìn thấy. */
const AHEAD_AT_FIRST = 50
const END = { on: { dataChange: true, itemLayout: true, layout: true, footerLayout: true } }

/** Có tin mới thì cả danh sách trượt lên cùng nhịp với tin đó. */
const SMOOTH_END = { ...END, animated: true }

const useStyles = makeStyles((look) => ({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  row: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingHorizontal: 10 },
  near: { paddingTop: 4 },
  far: { paddingTop: 12 },
  flash: { backgroundColor: look.selected, borderRadius: 16 },
  down: {
    position: 'absolute',
    right: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
  },
  badge: {
    position: 'absolute',
    top: -8,
    alignSelf: 'center',
    minWidth: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: look.accent,
  },
}))

const typeOf = (item: TimelineItem) => {
  // Tin chờ gửi rồi sẽ thành tin đã gửi ở đúng ô đó, nên coi như cùng loại.
  if (item.type === 'pending') return `user${item.message.files.length > 0 ? '-files' : ''}`
  if (item.type !== 'message') return item.type
  const { sender, files } = item.message
  return `${sender.kind}${files.length > 0 ? '-files' : ''}`
}
const seqOf = (item: TimelineItem | undefined) =>
  item?.type === 'message' ? item.message.seq : undefined

export interface Jump {
  seq: number
  /** Bấm lại đúng tin cũ vẫn nhảy. */
  key: string
}

interface Props {
  conversation: Conversation
  place: Place
  jump: Jump | undefined
  empty?: ReactNode
  list: RefObject<LegendListRef | null>
  /** Phần bị đầu trang nổi che. */
  head: number
  /** Chiều cao ô nhập đang nổi trên cuối danh sách. */
  composer: number
  bottom: number
}

/** Tin cần đứng tới lúc mở: tin được chỉ định, hoặc chỗ đang đọc lần trước. */
function useTarget({ place, jump }: Pick<Props, 'place' | 'jump'>) {
  const engine = useEngine()
  const spot = useMemo(() => engine.trail.spotOf(placeKey(place)), [engine, place])
  return jump ? { seq: jump.seq, shift: 0 } : spot && !spot.atEnd ? spot : undefined
}

export function MessageList(props: Props) {
  const { conversation, place, jump, empty, bottom, head } = props
  const engine = useEngine()
  const { accent } = useLook()
  const styles = useStyles()
  const { items, span } = useItems(conversation, place)
  const [target] = useState(useTarget(props))
  const [searched, setSearched] = useState(target === undefined)
  const loaded = span !== undefined
  // Chỗ cần đứng nằm ngoài phần đang có thì tải đoạn quanh nó trước rồi mới dựng danh sách.
  useEffect(() => {
    if (!loaded || searched || !target) return
    void engine.history.around(place, target.seq).finally(() => setSearched(true))
  }, [engine, place, loaded, searched, target])
  const online = useChat((state) => state.link === 'online')
  // Trang tin của kênh có thể gồm toàn tin ở topic khác, nên phải tải thêm cho đủ.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại sau mỗi trang, và khi có mạng
  useEffect(() => {
    if (!span || items.length >= MIN_ROWS) return
    void engine.history.older(place)
    void engine.history.newer(place)
  }, [engine, place, items.length, span, online])

  const ready = loaded && (searched || covers(span, target?.seq ?? 0))
  if (ready && items.length > 0) {
    return <Rows {...props} items={items} partial={span.to !== null} start={target} first={jump} />
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <View style={[styles.center, { paddingTop: head, paddingBottom: bottom + 80 }]}>
        {(span?.start || !online) && empty ? empty : <ActivityIndicator color={accent} />}
      </View>
    </KeyboardAvoidingView>
  )
}

function Rows({
  conversation,
  place,
  jump,
  first,
  list,
  head,
  composer,
  bottom,
  items,
  partial,
  start,
}: Props & {
  items: TimelineItem[]
  /** Đang xem một đoạn cũ, phía dưới còn tin chưa tải. */
  partial: boolean
  start: { seq: number; shift: number } | undefined
  first: Jump | undefined
}) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const styles = useStyles()
  const key = placeKey(place)
  const latest = useRef(items)
  latest.current = items
  const indexOf = (seq: number) => {
    const exact = latest.current.findIndex((item) => seqOf(item) === seq)
    return exact >= 0 ? exact : latest.current.findLastIndex((item) => (seqOf(item) ?? seq) < seq)
  }
  const [origin] = useState(() => {
    const index = start ? indexOf(start.seq) : -1
    if (!start || index < 0) return undefined
    return first ? { index, viewPosition: 0.3 } : { index, viewOffset: -start.shift }
  })
  const settled = useSettled()
  // Bàn phím lên thì cả danh sách được nâng lên nguyên khối, nên phần đầu cần thêm đúng chừng đó chỗ
  // trống để vẫn cuộn tới được tin cũ nhất.
  const lift = Math.max(0, useKeyboardHeight() - bottom)
  const arrivals = useArrivals(items)
  const day = useRef<DayHandle>(null)
  const dragged = useRef(false)
  // Bot đang trả lời thì chữ dài ra liên tục, cuộn có hiệu ứng sẽ đuổi theo không kịp.
  const talking = items.some((item) => item.type === 'run')
  const [away, setAway] = useState(Boolean(origin))
  const [seen, setSeen] = useState(() => engine.trail.spotOf(key)?.seen ?? Number.POSITIVE_INFINITY)
  const [flash, setFlash] = useState(first?.seq)
  const done = useRef(first?.key)

  // Nhảy tới một tin khi danh sách đã mở sẵn.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ nhảy khi có yêu cầu mới
  useEffect(() => {
    if (!jump || done.current === jump.key) return
    done.current = jump.key
    void engine.history.around(place, jump.seq).then(() => {
      setTimeout(() => {
        const index = indexOf(jump.seq)
        if (index >= 0) {
          void list.current?.scrollToIndex({ index, viewPosition: 0.3, animated: false })
        }
        setFlash(jump.seq)
      }, 32)
    })
  }, [jump])
  useEffect(() => {
    if (flash === undefined) return
    const timer = setTimeout(() => setFlash(undefined), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flash])

  const newest = items.reduce((max, item) => Math.max(max, seqOf(item) ?? 0), 0)
  const unseen = away
    ? items.filter(
        (item) =>
          item.type === 'message' && item.message.seq > seen && item.message.sender.id !== me.id,
      ).length
    : 0

  /** Nhớ chỗ đang đọc, để mở lại, gập hay mở máy đều đứng đúng chỗ. */
  const onScroll = () => {
    const state = list.current?.getState()
    if (!state) return
    const atEnd = state.isWithinMaintainScrollAtEndThreshold && !partial
    setAway(!atEnd)
    if (atEnd) setSeen(newest)
    let index = Math.max(0, state.start)
    while (index > 0 && seqOf(latest.current[index]) === undefined) index -= 1
    const seq = seqOf(latest.current[index])
    if (seq === undefined) return
    if (dragged.current) {
      const top = latest.current[index]
      if (top?.type === 'message') day.current?.show(top.message.createdAt)
    }
    const shift = state.scroll - state.positionAtIndex(index)
    engine.trail.keepSpot(key, { seq, shift, atEnd, seen: atEnd ? newest : Math.min(seen, newest) })
  }
  const toLatest = () => {
    if (partial) engine.history.latest(place)
    dragged.current = false
    setAway(false)
    setTimeout(() => void list.current?.scrollToEnd({ animated: !partial }), partial ? 48 : 0)
  }
  // Tự mình vừa gửi tin thì luôn về cuối, dù đang đọc phía trên.
  const sending = useChat(
    ({ pending }) => pending.filter((item) => placeKey({ topicId: null, ...item }) === key).length,
  )
  const before = useRef(sending)
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ khi số tin chờ gửi tăng
  useEffect(() => {
    if (sending > before.current) toLatest()
    before.current = sending
  }, [sending])

  const showNames = conversation.kind === 'channel'
  const renderItem = useCallback(
    ({ item }: { item: TimelineItem }) => {
      const style = [
        styles.row,
        'first' in item && !item.first ? styles.near : styles.far,
        ...(flash !== undefined && seqOf(item) === flash ? [styles.flash] : []),
      ]
      const row = <TimelineRow item={item} showNames={showNames} />
      const at = arrivals.get(item.key)
      if (at === undefined) return <View style={style}>{row}</View>
      return (
        <Arrive key={item.key} at={at} style={style}>
          {row}
        </Arrive>
      )
    },
    [styles, showNames, flash, arrivals],
  )
  return (
    <View style={styles.fill}>
      <KeyboardStickyView offset={{ closed: 0, opened: bottom }} style={styles.fill}>
        <LegendList
          ref={list}
          data={items}
          keyExtractor={(item) => item.key}
          getItemType={typeOf}
          renderItem={renderItem}
          extraData={flash}
          estimatedItemSize={76}
          recycleItems
          drawDistance={settled ? AHEAD : AHEAD_AT_FIRST}
          {...(origin ? { initialScrollIndex: origin } : { initialScrollAtEnd: true })}
          alignItemsAtEnd
          maintainScrollAtEnd={partial ? false : talking ? END : SMOOTH_END}
          maintainScrollAtEndThreshold={0.12}
          maintainVisibleContentPosition
          onStartReached={() => void engine.history.older(place)}
          onStartReachedThreshold={1.5}
          onEndReached={() => void engine.history.newer(place)}
          onEndReachedThreshold={1}
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            dragged.current = true
          }}
          onScrollEndDrag={({ nativeEvent }) => {
            // Thả tay khi danh sách đứng yên thì không có đoạn trôi tiếp để chờ.
            if (!nativeEvent.velocity?.y) dragged.current = false
          }}
          onMomentumScrollEnd={() => {
            dragged.current = false
          }}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          ListHeaderComponent={<View style={{ height: head + lift }} />}
          ListFooterComponent={<View style={{ height: composer + 8 }} />}
          style={styles.fill}
        />
        {away && (
          <Animated.View
            entering={FadeIn.duration(120)}
            exiting={FadeOut.duration(120)}
            style={[styles.down, { bottom: composer + 10 }]}
          >
            <IconButton
              icon="chevronDown"
              label={unseen > 0 ? t('chat.unseen', { count: unseen }) : t('chat.newMessages')}
              onPress={toLatest}
            />
            {unseen > 0 && (
              <View style={[styles.badge, StyleSheet.flatten({ pointerEvents: 'none' })]}>
                <Txt size={11} weight={700} tone="onAccent">
                  {unseen > 99 ? '99+' : unseen}
                </Txt>
              </View>
            )}
          </Animated.View>
        )}
      </KeyboardStickyView>
      <DayFloat ref={day} top={head + 4} />
    </View>
  )
}
