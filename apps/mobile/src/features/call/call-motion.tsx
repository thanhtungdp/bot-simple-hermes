import type { CallPhase } from '@simple/chat-core'
import { type ReactNode, useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { makeStyles } from '../../state/theme'
import { useCalls } from './call-provider'

const SAMPLE_MS = 50
const BARS = 21
const MIDDLE = (BARS - 1) / 2
/** Vòng ngoài đuổi theo tiếng nói chậm hơn vòng trong, nên cả cụm lan ra như gợn nước. */
const RINGS = [
  { reach: 0.22, damping: 18 },
  { reach: 0.45, damping: 26 },
  { reach: 0.75, damping: 38 },
]
const FACE = 152

const useStyles = makeStyles((look) => ({
  face: { width: FACE, height: FACE, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    inset: 12,
    borderRadius: FACE,
    backgroundColor: look.accent,
    opacity: 0.1,
  },
  ripple: {
    position: 'absolute',
    inset: 8,
    borderRadius: FACE,
    borderWidth: 2,
    borderColor: look.accent,
  },
  waves: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 4, height: 48, borderRadius: 2, backgroundColor: look.muted },
  active: { backgroundColor: look.accent },
}))

/** Vài mức âm thanh gần nhất, mới nhất đứng đầu. Chỉ đi thẳng vào phần chuyển động, không vẽ lại màn hình. */
export function useLevels(): SharedValue<number[]> {
  const calls = useCalls()
  const levels = useSharedValue<number[]>(Array.from({ length: MIDDLE + 1 }, () => 0))
  useEffect(() => {
    const timer = setInterval(() => {
      const level = calls.level()
      levels.value = [level, ...levels.value.slice(0, MIDDLE)]
    }, SAMPLE_MS)
    return () => clearInterval(timer)
  }, [calls, levels])
  return levels
}

function Ring({ levels, reach, damping }: { levels: SharedValue<number[]> } & (typeof RINGS)[0]) {
  const styles = useStyles()
  const size = useDerivedValue(() =>
    withSpring(1 + (levels.value[0] ?? 0) * reach, { damping, stiffness: 180 }),
  )
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }))
  return <Animated.View style={[styles.ring, style]} />
}

function Ripple({ wave }: { wave: number }) {
  const styles = useStyles()
  const part = useSharedValue(0)
  useEffect(() => {
    part.value = withDelay(
      wave * 1300,
      withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1),
    )
    return () => cancelAnimation(part)
  }, [part, wave])
  const style = useAnimatedStyle(() => ({
    opacity: part.value === 0 ? 0 : 0.5 * (1 - part.value),
    transform: [{ scale: 0.85 + part.value * 0.55 }],
  }))
  return <Animated.View style={[styles.ripple, style]} />
}

/** Gợn sóng quanh mặt bot: lan đều khi chờ nghe hoặc đang nói, nở theo tiếng của người dùng. */
export function Pulse(props: {
  phase: CallPhase
  levels: SharedValue<number[]>
  children: ReactNode
}) {
  const { phase, levels, children } = props
  const styles = useStyles()
  return (
    <View style={styles.face}>
      {(phase === 'listening' || phase === 'speaking') &&
        [0, 1].map((wave) => <Ripple key={wave} wave={wave} />)}
      {RINGS.map((ring) => (
        <Ring key={ring.reach} levels={levels} {...ring} />
      ))}
      {children}
    </View>
  )
}

function Bar({ far, active, levels }: { far: number; active: boolean; levels: Levels }) {
  const styles = useStyles()
  const style = useAnimatedStyle(() => {
    const level = Math.sqrt(levels.value[far] ?? 0) * (1 - (far / MIDDLE) * 0.55)
    return {
      transform: [{ scaleY: withTiming(Math.min(1, 0.12 + level), { duration: SAMPLE_MS + 20 }) }],
    }
  })
  return <Animated.View style={[styles.bar, active && styles.active, style]} />
}
type Levels = SharedValue<number[]>

/** Dải sóng chạy từ giữa ra hai bên theo giọng nói, để người nói thấy ngay là micro có nghe. */
export function Waves({ active, levels }: { active: boolean; levels: Levels }) {
  const styles = useStyles()
  return (
    <View style={StyleSheet.flatten(styles.waves)} accessibilityElementsHidden>
      {Array.from({ length: BARS }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: số vạch cố định
        <Bar key={i} far={Math.abs(i - MIDDLE)} active={active} levels={levels} />
      ))}
    </View>
  )
}
