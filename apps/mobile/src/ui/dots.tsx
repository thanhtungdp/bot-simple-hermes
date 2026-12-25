import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useLook } from '../state/theme'

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3, marginLeft: 6, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
})

function Dot({ clock, delay }: { clock: SharedValue<number>; delay: number }) {
  const { accent } = useLook()
  const style = useAnimatedStyle(() => {
    const at = (clock.value + 1 - delay) % 1
    const lift = at < 0.5 ? Math.sin(at * 2 * Math.PI) : 0
    return { opacity: 0.4 + lift * 0.6, transform: [{ translateY: -2 * lift }] }
  })
  return <Animated.View style={[styles.dot, { backgroundColor: accent }, style]} />
}

/** Ba chấm nhấp nhô khi có người đang trả lời. Chạy hoàn toàn trên luồng giao diện. */
export function Dots() {
  const clock = useSharedValue(0)
  useEffect(() => {
    clock.value = withRepeat(withTiming(1, { duration: 1_100 }), -1)
    return () => cancelAnimation(clock)
  }, [clock])
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no">
      <Dot clock={clock} delay={0} />
      <Dot clock={clock} delay={0.15} />
      <Dot clock={clock} delay={0.3} />
    </View>
  )
}
