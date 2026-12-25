import { type ReactNode, useEffect, useRef, useState } from 'react'
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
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
import { useLocale } from '../state/locale'
import { makeStyles, useLook } from '../state/theme'
import { Icon, type IconName } from './icon'
import { Press } from './press'
import { type Action, ActionRow } from './sheet'
import { Txt } from './text'

export type HoldAction = Omit<Action, 'danger'>

/** Số ô ở hàng chính, kể cả ô "Khác". */
const COLUMNS = 4
const OPEN = { duration: 230, easing: Easing.out(Easing.cubic) }
const SHUT = { duration: 170, easing: Easing.in(Easing.quad) }
const SPRING = { damping: 30, stiffness: 320, mass: 0.8, overshootClamping: true }
/** Kéo xuống quá chừng này, hoặc hất nhanh xuống, là đóng. */
const CLOSE_AT = 70
const FLING = 700

const useStyles = makeStyles((look) => ({
  back: { ...StyleSheet.absoluteFill, backgroundColor: look.overlay },
  sheet: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: look.surface,
  },
  grip: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 12,
    backgroundColor: look.line,
  },
  grid: { flexDirection: 'row', paddingHorizontal: 8, paddingBottom: 8 },
  cell: {
    flex: 1,
    minHeight: 78,
    borderRadius: 16,
    paddingHorizontal: 4,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 8,
  },
  label: { textAlign: 'center' },
}))

function Cell({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const look = useLook()
  const styles = useStyles()
  return (
    <Press onPress={onPress} style={styles.cell}>
      <Icon name={icon} size={24} color={look.accent} />
      <Txt size={13} numberOfLines={2} style={styles.label}>
        {label}
      </Txt>
    </Press>
  )
}

/**
 * Bảng mở khi giữ vào một mục. Nó nằm ngay trong app chứ không mở cửa sổ mới, và vẽ sẵn cả phần
 * "Khác" bên dưới mép màn hình, nên mọi chuyển động chỉ là trượt một tấm có sẵn.
 */
export function HoldSheet({
  label,
  actions,
  top,
  onClose,
}: {
  label: string
  actions: HoldAction[]
  /** Hàng đầu bảng. Gọi `close` để đóng êm rồi mới làm việc. */
  top?: (close: (then: () => void) => void) => ReactNode
  onClose: () => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const [open, setOpen] = useState(false)
  const closing = useRef(false)
  /** Đọc lại một giá trị chung ngay sau khi ghi có thể ra số cũ, nên kích thước đo được giữ ở đây. */
  const size = useRef<{ all?: number; rest?: number; shown?: boolean }>({})
  /** Tấm đang nằm thấp hơn chỗ mở hết bao nhiêu điểm. */
  const y = useSharedValue(0)
  const height = useSharedValue(0)
  const extra = useSharedValue(0)
  const from = useSharedValue(0)
  const ready = useSharedValue(false)

  const fits = actions.length <= COLUMNS
  const main = fits ? actions : actions.slice(0, COLUMNS - 1)
  const rest = fits ? [] : actions.slice(COLUMNS - 1)

  /** Android đo tấm lớn và phần con theo thứ tự nào cũng được, đủ cả hai mới bắt đầu trượt. */
  const measured = (part: { all?: number; rest?: number }) => {
    const known = Object.assign(size.current, part)
    if (known.all === undefined || (rest.length > 0 && known.rest === undefined)) return
    height.value = known.all
    extra.value = known.rest ?? 0
    if (known.shown || closing.current) return
    known.shown = true
    y.value = known.all
    ready.value = true
    y.value = withTiming(known.rest ?? 0, OPEN)
  }
  const finish = (then?: () => void) => {
    onClose()
    then?.()
  }
  const close = (then?: () => void) => {
    if (closing.current) return
    closing.current = true
    y.value = withTiming(height.value, SHUT, () => scheduleOnRN(finish, then))
  }
  const more = () => {
    setOpen(true)
    y.value = withSpring(0, SPRING)
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ cần một lần khi bảng hiện ra
  useEffect(() => {
    Keyboard.dismiss()
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => back.remove()
  }, [])

  const drag = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .onStart(() => {
      from.value = y.value
    })
    .onUpdate(({ translationY }) => {
      y.value = Math.max(0, from.value + translationY)
    })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > CLOSE_AT || velocityY > FLING) return scheduleOnRN(close)
      const up = translationY < -CLOSE_AT / 2 || velocityY < -FLING
      if (up) scheduleOnRN(setOpen, true)
      y.value = withSpring(up ? 0 : from.value, SPRING)
    })

  const slide = useAnimatedStyle(() => ({
    opacity: ready.value ? 1 : 0,
    transform: [{ translateY: y.value }],
  }))
  const dim = useAnimatedStyle(() => {
    const shown = height.value - extra.value
    return {
      opacity: ready.value ? interpolate(y.value - extra.value, [0, shown], [1, 0], 'clamp') : 0,
    }
  })
  /** Khi chưa mở "Khác", phần này không được lấp ló ở mép dưới. */
  const reveal = useAnimatedStyle(() => ({
    opacity: extra.value > 0 ? interpolate(y.value, [0, extra.value], [1, 0], 'clamp') : 1,
  }))
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1 }]} accessibilityViewIsModal>
      <Animated.View style={[styles.back, dim]}>
        <Pressable
          style={{ flex: 1 }}
          accessibilityLabel={t('common.close')}
          onPress={() => close()}
        />
      </Animated.View>
      <GestureDetector gesture={drag}>
        <Animated.View
          accessibilityLabel={label}
          style={[styles.sheet, { paddingBottom: bottom + 8 }, slide]}
          onLayout={({ nativeEvent }) => measured({ all: nativeEvent.layout.height })}
        >
          <View style={styles.grip} />
          {top?.(close)}
          <View style={styles.grid}>
            {main.map(({ icon, label: name, onPress }) => (
              <Cell key={name} icon={icon} label={name} onPress={() => close(onPress)} />
            ))}
            {rest.length > 0 && !open && (
              <Cell icon="more" label={t('message.more')} onPress={more} />
            )}
          </View>
          {rest.length > 0 && (
            <Animated.View
              style={reveal}
              accessibilityElementsHidden={!open}
              importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
              onLayout={({ nativeEvent }) => measured({ rest: nativeEvent.layout.height })}
            >
              {rest.map((action) => (
                <ActionRow key={action.label} {...action} onPress={() => close(action.onPress)} />
              ))}
            </Animated.View>
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}
