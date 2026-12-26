import type { Message } from '@simple/contracts'
import type { ReactNode } from 'react'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { SideScroll } from '../swipe-back/swipe-back'
import { buzz, useGestures, useHeld } from './hold-menu'
import { useToggleReaction } from './reactions'

const HOLD_MS = 300
const SWIPE_AT = 54
const SWIPE_MAX = 84
/** Vuốt từ mép màn hình là lệnh quay lại của điện thoại. */
const EDGE = 24
const SPRING = { damping: 26, stiffness: 320, mass: 0.7 }

const useStyles = makeStyles((look) => ({
  hint: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    right: -44,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
}))

/** Bảng và đoạn mã tự cuộn ngang, nên tin có chúng thì không bắt cử chỉ vuốt. */
const scrollsSideways = (text: string) => text.includes('```') || /\n\s*\|/.test(`\n${text}`)

/**
 * Vuốt ngang để trả lời, giữ để mở bảng, nhấn đúp để thả tim. Chuyển động chạy trọn trên luồng giao diện, nên vẫn dính
 * ngón tay kể cả khi app đang bận nhận tin.
 */
export function MessageGestures({
  message,
  canThread,
  children,
}: {
  message: Message
  canThread: boolean
  children: ReactNode
}) {
  const { reply } = useGestures()
  const toggle = useToggleReaction()
  const canReply = useMe().permissions.includes('chat.write')
  const look = useLook()
  const styles = useStyles()
  const sideways = scrollsSideways(message.text)
  const shift = useSharedValue(0)
  const passed = useSharedValue(false)

  const open = () => {
    buzz()
    useHeld.setState({ held: { message, canThread, reply } })
  }
  const answer = () => reply(message)
  const love = () => toggle(message, '❤️')

  const press = Gesture.LongPress()
    .minDuration(HOLD_MS)
    .maxDistance(12)
    .onStart(() => {
      scheduleOnRN(open)
    })
  const twice = Gesture.Tap()
    .enabled(canReply)
    .numberOfTaps(2)
    .maxDelay(260)
    .maxDistance(12)
    .onEnd((_, done) => {
      if (done) scheduleOnRN(love)
    })
  const swipe = Gesture.Pan()
    .enabled(canReply && !sideways)
    .activeOffsetX(-14)
    .failOffsetX(8)
    .failOffsetY([-10, 10])
    .hitSlop({ right: -EDGE })
    .onUpdate(({ translationX }) => {
      shift.value = Math.max(-SWIPE_MAX, Math.min(0, translationX))
      const far = shift.value <= -SWIPE_AT
      if (far && !passed.value) scheduleOnRN(buzz)
      passed.value = far
    })
    .onFinalize(() => {
      if (passed.value) scheduleOnRN(answer)
      passed.value = false
      shift.value = withSpring(0, SPRING)
    })

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }))
  const hint = useAnimatedStyle(() => {
    const part = Math.min(1, -shift.value / SWIPE_AT)
    return { opacity: part, transform: [{ scale: interpolate(part, [0, 1], [0.6, 1]) }] }
  })
  const row = (
    <GestureDetector gesture={Gesture.Race(swipe, press, twice)}>
      <Animated.View style={slide}>
        {children}
        <Animated.View style={[styles.hint, hint]}>
          <Icon name="reply" size={18} color={look.accent} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )
  return sideways ? <SideScroll>{row}</SideScroll> : row
}
