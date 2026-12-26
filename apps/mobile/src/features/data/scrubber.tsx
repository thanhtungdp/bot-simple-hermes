import { formatNumber } from '@simple/contracts/table-values'
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'

const STAY_MS = 1_400
const THUMB = 48
/** Mỗi lần vuốt lên xuống của trình đọc màn hình thì đi chừng này phần của bảng. */
const LEAP = 0.1

const useStyles = makeStyles((look) => ({
  rail: { position: 'absolute', top: 8, right: 0, width: 44, pointerEvents: 'box-none' },
  grip: { width: 44, height: THUMB, alignItems: 'flex-end', justifyContent: 'center' },
  thumb: {
    width: 28,
    height: THUMB,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.dock,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: look.line,
    boxShadow: look.shadow,
  },
  label: {
    position: 'absolute',
    right: 56,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: look.accent,
    pointerEvents: 'none',
  },
  up: { transform: [{ rotate: '180deg' }] },
}))

export interface ScrubberHandle {
  /** Danh sách vừa cuộn tới dòng này. */
  at: (index: number) => void
}

/** Tay cầm ở mép phải: kéo để tới thẳng chỗ bất kỳ trong bảng dài. Tự hiện lúc cuộn rồi mờ đi. */
export function Scrubber(props: {
  ref: Ref<ScrubberHandle>
  count: number
  bottom: number
  onJump: (index: number) => void
}) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { muted } = useLook()
  const { ref, count, bottom, onJump } = props
  const [height, setHeight] = useState(0)
  const [shown, setShown] = useState(false)
  /** Đang kéo tới dòng nào. */
  const [target, setTarget] = useState<number>()
  const place = useSharedValue(0)
  const seen = useSharedValue(0)
  const start = useRef(0)
  const now = useRef(0)
  const held = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const room = Math.max(1, height - THUMB)
  const last = Math.max(1, count - 1)
  const indexAt = (y: number) => Math.round((y / room) * last)
  const appear = () => {
    if (!shown) setShown(true)
    seen.value = withTiming(1, { duration: 120 })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (held.current) return
      seen.value = withTiming(0, { duration: 220 })
      setShown(false)
    }, STAY_MS)
  }
  useImperativeHandle(ref, () => ({
    at: (index) => {
      now.current = index
      if (held.current) return
      place.value = Math.min(1, index / last)
      appear()
    },
  }))
  const jump = (index: number) => {
    now.current = index
    onJump(index)
  }
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin(() => {
      held.current = true
      start.current = place.value * room
      setTarget(indexAt(start.current))
    })
    .onUpdate(({ translationY }) => {
      const y = Math.min(room, Math.max(0, start.current + translationY))
      place.value = y / room
      setTarget(indexAt(y))
    })
    .onFinalize((_event, moved) => {
      const to = indexAt(place.value * room)
      held.current = false
      setTarget(undefined)
      appear()
      if (moved && to !== indexAt(start.current)) jump(to)
    })
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: place.value * room }] }))
  const fade = useAnimatedStyle(() => ({ opacity: seen.value }))
  return (
    <View
      style={[styles.rail, { bottom }]}
      onLayout={({ nativeEvent }: LayoutChangeEvent) => setHeight(nativeEvent.layout.height)}
    >
      <Animated.View style={[move, fade, { pointerEvents: shown ? 'auto' : 'none' }]}>
        <GestureDetector gesture={pan}>
          <View
            style={styles.grip}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('data.scrub')}
            accessibilityValue={{ min: 1, max: count, now: now.current + 1 }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent }) => {
              const way = nativeEvent.actionName === 'increment' ? 1 : -1
              jump(Math.round(Math.min(last, Math.max(0, now.current + way * last * LEAP))))
            }}
          >
            <View style={styles.thumb}>
              <Icon name="chevronUp" size={14} color={muted} />
              <Icon name="chevronDown" size={14} color={muted} />
            </View>
          </View>
        </GestureDetector>
        {target !== undefined && (
          <View style={[styles.label, { top: (THUMB - 36) / 2 }]}>
            <Txt size={15} weight={700} tone="onAccent" numberOfLines={1}>
              {`${formatNumber(target + 1, locale)} / ${formatNumber(count, locale)}`}
            </Txt>
          </View>
        )}
      </Animated.View>
    </View>
  )
}
