import { useFocusEffect, useNavigation } from 'expo-router'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import {
  type LayoutChangeEvent,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useLook } from '../../state/theme'
import { backGesture, here, moving, NOBODY, progress, width } from './swipe-state'

/** Phần gốc của `react-native-screens`: gắn lại trang bên dưới để thấy được nó trong lúc kéo. */
interface Screens {
  startTransition: (stack: number) => { canStartTransition: boolean }
  finishTransition: (stack: number, canceled: boolean) => void
}
const findScreens = () =>
  (globalThis as unknown as { RNScreensTurboModule?: Screens }).RNScreensTurboModule

const START = 16
/** Đi quá phần này của bề ngang, hoặc hất đủ nhanh, thì quay lại. */
const FAR = 0.35
const FAST = 650
/** Trang bên dưới trượt theo chậm hơn, như Telegram. */
const PARALLAX = 0.28
const REST_MS = 300
const EASE = Easing.out(Easing.cubic)

const styles = StyleSheet.create({ fill: { flex: 1 } })

/**
 * Vuốt sang phải ở bất cứ đâu để quay lại. Android không có sẵn cử chỉ này khi máy dùng ba nút.
 * Mọi khung hình chạy trên luồng giao diện, chỉ báo cho app lúc bắt đầu và lúc xong.
 */
export function SwipeStack({
  children,
}: {
  /** `still`: tắt hiệu ứng chuyển trang, vì ngón tay đã đưa trang đi rồi. */
  children: (parts: { still: boolean; nativeProps: object }) => ReactNode
}) {
  const stack = useSharedValue(-1)
  const held = useSharedValue(false)
  const [still, setStill] = useState(false)

  const pan = useMemo(() => {
    const screens = findScreens()
    // Trang đi khỏi ngăn xếp rồi mới trả hiệu ứng cho lần chuyển trang sau.
    const rest = () => setTimeout(() => setStill(false), REST_MS)
    const settle = (back: boolean, speed: number) => {
      'worklet'
      const left = back ? 1 - progress.value : progress.value
      const natural = (left * width.value * 1_000) / Math.max(speed, 1)
      const duration = Math.min(240, Math.max(90, natural))
      progress.value = withTiming(back ? 1 : 0, { duration, easing: EASE }, () => {
        screens?.finishTransition(stack.value, !back)
        held.value = false
        if (!back) moving.value = NOBODY
        scheduleOnRN(rest)
      })
    }
    return Gesture.Pan()
      .withRef(backGesture)
      .maxPointers(1)
      .activeOffsetX(START)
      .failOffsetX(-10)
      .failOffsetY([-12, 12])
      .onStart(() => {
        if (held.value || !here.value.able || stack.value < 0 || !screens) return
        if (!screens.startTransition(stack.value).canStartTransition) return
        held.value = true
        progress.value = 0
        moving.value = here.value
        scheduleOnRN(setStill, true)
      })
      .onUpdate(({ translationX }) => {
        if (!held.value || width.value === 0) return
        progress.value = Math.min(1, Math.max(0, (translationX - START) / width.value))
      })
      .onFinalize(({ velocityX }, success) => {
        if (!held.value) return
        const back = success && velocityX > -200 && (progress.value > FAR || velocityX > FAST)
        settle(back, Math.abs(velocityX))
      })
  }, [stack, held])

  const nativeProps = useMemo(
    () => ({
      onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
        const { target, layout } = nativeEvent as typeof nativeEvent & { target?: number }
        if (typeof target === 'number') stack.value = target
        width.value = layout.width
      },
    }),
    [stack],
  )
  return (
    <GestureDetector gesture={pan}>
      <View style={styles.fill} collapsable={false}>
        {children({ still, nativeProps })}
      </View>
    </GestureDetector>
  )
}

/** Bọc từng trang trong ngăn xếp để trang đi theo ngón tay. */
export function SwipePage(props: {
  id: string
  /** Trang gốc: không tự tô nền, vì nền chuyển màu của app nằm phía sau nó. */
  root: boolean
  able: boolean
  children: ReactNode
}) {
  const { id, root, able, children } = props
  const navigation = useNavigation()
  const { surface, shadow, liquid } = useLook()
  useFocusEffect(
    useCallback(() => {
      const routes = navigation.getState()?.routes ?? []
      const below = routes[routes.findIndex(({ key }) => key === id) - 1]?.key ?? ''
      here.value = { top: id, below, able: able && below !== '' }
    }, [navigation, id, able]),
  )
  const style = useAnimatedStyle(() => {
    const { top, below } = moving.value
    let move = 0
    if (id === top) move = progress.value * width.value
    else if (id === below) move = (progress.value - 1) * PARALLAX * width.value
    return { transform: [{ translateX: move }] }
  })
  const paint = !(root && liquid) && { backgroundColor: surface }
  return (
    <Animated.View style={[styles.fill, paint, !root && { boxShadow: shadow }, style]}>
      {children}
    </Animated.View>
  )
}

/** Vùng cuộn ngang bên trong trang: chạm vào đây thì cú vuốt thuộc về nó. */
export function SideScroll({
  on = true,
  style,
  children,
}: {
  on?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const own = useMemo(() => Gesture.Manual().enabled(on).blocksExternalGesture(backGesture), [on])
  return (
    <GestureDetector gesture={own}>
      <View collapsable={false} style={style}>
        {children}
      </View>
    </GestureDetector>
  )
}
