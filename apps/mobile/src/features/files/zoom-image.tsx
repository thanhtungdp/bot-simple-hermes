import { Image } from 'expo-image'
import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { remoteSource } from './message-files'

const MAX_SCALE = 6
const TAP_SCALE = 2.5
const QUICK = { duration: 180 }

const styles = StyleSheet.create({ fill: { flex: 1 } })

/** Chụm hai ngón, bấm đúp, kéo. Hết phóng to thì trả cử chỉ vuốt lại cho danh sách ảnh. */
export function ZoomImage(props: {
  id: string
  name: string
  hasPreview: boolean
  width: number
  height: number
  onZoom: (zoomed: boolean) => void
}) {
  const { id, name, hasPreview, width, height, onZoom } = props
  const [zoomed, setZoomed] = useState(false)
  const scale = useSharedValue(1)
  const start = useSharedValue(1)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const from = useSharedValue({ x: 0, y: 0 })

  const report = (next: boolean) => {
    setZoomed(next)
    onZoom(next)
  }
  /** Không cho kéo ảnh ra khỏi khung. */
  const hold = (value: number, size: number) => {
    'worklet'
    const room = (size * (scale.value - 1)) / 2
    return Math.max(-room, Math.min(room, value))
  }
  const reset = () => {
    'worklet'
    scale.value = withTiming(1, QUICK)
    x.value = withTiming(0, QUICK)
    y.value = withTiming(0, QUICK)
    scheduleOnRN(report, false)
  }
  const pinch = Gesture.Pinch()
    .onStart(() => {
      start.value = scale.value
    })
    .onUpdate((event) => {
      const next = Math.min(MAX_SCALE, Math.max(0.8, start.value * event.scale))
      const ratio = next / scale.value
      const focusX = event.focalX - width / 2
      const focusY = event.focalY - height / 2
      scale.value = next
      x.value = hold(focusX - (focusX - x.value) * ratio, width)
      y.value = hold(focusY - (focusY - y.value) * ratio, height)
    })
    .onEnd(() => {
      if (scale.value < 1.05) reset()
      else scheduleOnRN(report, true)
    })
  const pan = Gesture.Pan()
    .enabled(zoomed)
    .onStart(() => {
      from.value = { x: x.value, y: y.value }
    })
    .onUpdate(({ translationX, translationY }) => {
      x.value = hold(from.value.x + translationX, width)
      y.value = hold(from.value.y + translationY, height)
    })
  const tap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      if (scale.value > 1.05) return reset()
      scale.value = withTiming(TAP_SCALE, QUICK)
      x.value = withTiming((width / 2 - event.x) * (TAP_SCALE - 1), QUICK)
      y.value = withTiming((height / 2 - event.y) * (TAP_SCALE - 1), QUICK)
      scheduleOnRN(report, true)
    })
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }))
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, tap)}>
      <Animated.View style={[{ width, height }, moved]}>
        <Image
          source={remoteSource(id)}
          // Ảnh nhỏ đã có sẵn trong máy, nên hiện ngay rồi mới thay bằng ảnh đủ nét.
          placeholder={remoteSource(id, hasPreview ? '?preview=true' : '')}
          placeholderContentFit="contain"
          contentFit="contain"
          accessibilityLabel={name}
          style={styles.fill}
        />
      </Animated.View>
    </GestureDetector>
  )
}
