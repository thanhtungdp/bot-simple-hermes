import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from 'react'
import {
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { create } from 'zustand'
import { useLocale } from '../state/locale'
import { makeStyles } from '../state/theme'
import { Txt } from './text'

const OPEN = { duration: 230, easing: Easing.out(Easing.cubic) }
const SHUT = { duration: 170, easing: Easing.in(Easing.quad) }
const SPRING = { damping: 30, stiffness: 320, mass: 0.8, overshootClamping: true }
/** Kéo xuống quá chừng này, hoặc hất nhanh xuống, là đóng. */
const CLOSE_AT = 70
const FLING = 700
/** Còn cách cuối chừng này điểm thì báo để vẽ thêm. */
const NEAR_END = 900

export interface SheetProps {
  title?: string
  /** Các nút ở góc phải, ngang hàng với tên. */
  actions?: ReactNode
  onClose: () => void
  /** Sắp cuộn hết nội dung. */
  onEnd?: (() => void) | undefined
  children: ReactNode
}
interface Entry extends SheetProps {
  id: string
  /** Nơi mở đã bỏ bảng đi, bảng đang trượt xuống. */
  leaving: boolean
}

const useSheets = create<{ list: Entry[] }>(() => ({ list: [] }))
const put = (entry: Entry) =>
  useSheets.setState(({ list }) => ({
    list: list.some(({ id }) => id === entry.id)
      ? list.map((known) => (known.id === entry.id ? entry : known))
      : [...list, entry],
  }))
const leave = (id: string) =>
  useSheets.setState(({ list }) => ({
    list: list.map((entry) => (entry.id === id ? { ...entry, leaving: true } : entry)),
  }))
const drop = (id: string) =>
  useSheets.setState(({ list }) => ({ list: list.filter((entry) => entry.id !== id) }))

const useStyles = makeStyles((look) => ({
  layer: { ...StyleSheet.absoluteFill, zIndex: 2 },
  back: { ...StyleSheet.absoluteFill, backgroundColor: look.overlay },
  room: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '82%',
    alignSelf: 'center',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: look.surface,
  },
  head: { paddingTop: 8, paddingBottom: 6 },
  grip: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    backgroundColor: look.line,
  },
  top: { flexDirection: 'row', alignItems: 'center', paddingTop: 14, paddingBottom: 2 },
  title: { flex: 1, paddingHorizontal: 22 },
  /** Nút cao hơn chữ, nhưng đầu tấm không được cao thêm. */
  actions: { flexDirection: 'row', marginVertical: -10, paddingRight: 12 },
}))

/**
 * Tấm trượt lên từ đáy, trong tầm ngón cái. Nơi mở chỉ khai nội dung, còn tấm được vẽ ở lớp trên
 * cùng của app: không mở cửa sổ mới của hệ điều hành nên không giật, và đóng lúc nào cũng trượt êm.
 */
export function Sheet({ title, actions, onClose, onEnd, children }: SheetProps) {
  const id = useId()
  useLayoutEffect(() => {
    Keyboard.dismiss()
    return () => leave(id)
  }, [id])
  // Nội dung đổi theo mỗi lần nơi mở vẽ lại, nên lần nào cũng gửi lên.
  useLayoutEffect(() =>
    put({ id, onClose, onEnd, children, actions, leaving: false, ...(title && { title }) }),
  )
  return null
}

function Panel({ entry }: { entry: Entry }) {
  const { id, title, actions, onClose, onEnd, children, leaving } = entry
  const { t } = useLocale()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const { height: screen } = useWindowDimensions()
  const shown = useRef(false)
  const close = useRef(onClose)
  /** Tấm nằm thấp hơn chỗ của nó bao nhiêu điểm. Đo xong chiều cao mới bắt đầu trượt. */
  const y = useSharedValue(screen)
  const height = useSharedValue(screen)

  useEffect(() => {
    close.current = onClose
  }, [onClose])
  useEffect(() => {
    if (leaving) y.value = withTiming(height.value, SHUT, () => scheduleOnRN(drop, id))
  }, [leaving, id, y, height])
  useEffect(() => {
    if (leaving) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close.current()
      return true
    })
    return () => back.remove()
  }, [leaving])

  const measured = (tall: number) => {
    height.value = tall
    if (shown.current) return
    shown.current = true
    y.value = tall
    y.value = withTiming(0, OPEN)
  }
  const drag = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .onUpdate(({ translationY }) => {
      y.value = Math.max(0, translationY)
    })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > CLOSE_AT || velocityY > FLING) scheduleOnRN(onClose)
      else y.value = withSpring(0, SPRING)
    })
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const dim = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, height.value], [1, 0], 'clamp'),
  }))
  return (
    <View
      style={[styles.layer, { pointerEvents: leaving ? 'none' : 'auto' }]}
      accessibilityViewIsModal={!leaving}
    >
      <Animated.View style={[styles.back, dim]}>
        <Pressable style={{ flex: 1 }} accessibilityLabel={t('common.close')} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={styles.room}>
        <Animated.View
          style={[styles.sheet, slide]}
          onLayout={({ nativeEvent }) => measured(nativeEvent.layout.height)}
        >
          <GestureDetector gesture={drag}>
            <View style={styles.head} collapsable={false}>
              <View style={styles.grip} />
              {title && (
                <View style={styles.top}>
                  <Txt size={18} weight={700} accessibilityRole="header" style={styles.title}>
                    {title}
                  </Txt>
                  {actions && <View style={styles.actions}>{actions}</View>}
                </View>
              )}
            </View>
          </GestureDetector>
          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingBottom: bottom + 8 }}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            {...(onEnd && {
              scrollEventThrottle: 60,
              onScroll: ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
                const left = contentSize.height - contentOffset.y - layoutMeasurement.height
                if (left < NEAR_END) onEnd()
              },
            })}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  )
}

/** Chỗ vẽ mọi tấm trượt, đặt một lần ở lớp trên cùng của app. */
export function SheetHost() {
  const list = useSheets((state) => state.list)
  return list.map((entry) => <Panel key={entry.id} entry={entry} />)
}
