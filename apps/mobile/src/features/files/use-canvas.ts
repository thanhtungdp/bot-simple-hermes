import { useState } from 'react'
import { Gesture } from 'react-native-gesture-handler'
import {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

const MAX_SCALE = 5
const TAP_SCALE = 2.2
const QUICK = { duration: 200 }

export interface Sight {
  /** Trang đầu và trang cuối đang nằm trong khung. */
  first: number
  last: number
  /** Độ phóng lúc ngón tay đã buông, để vẽ lại cho nét. */
  scale: number
}

/**
 * Cả tài liệu là một tấm dài, kéo và phóng tự do. Mọi cử chỉ chạy trên luồng giao diện, React chỉ
 * được báo khi trang trong khung thay đổi.
 */
export function useCanvas(props: {
  width: number
  height: number
  /** Mép trên của từng trang, phần tử cuối là chiều cao cả tài liệu. */
  tops: number[]
  onZoom: (zoomed: boolean) => void
}) {
  const { width, height, tops, onZoom } = props
  const full = tops.at(-1) ?? 0
  const [zoomed, setZoomed] = useState(false)
  const [sight, setSight] = useState<Sight>({ first: 0, last: 0, scale: 1 })
  const scale = useSharedValue(1)
  const settled = useSharedValue(1)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const start = useSharedValue({ x: 0, y: 0, scale: 1 })

  /** Khoảng được phép kéo. Tài liệu thấp hơn khung thì nằm giữa. */
  const rangeX = (size: number): [number, number] => {
    'worklet'
    return [Math.min(0, width - width * size), 0]
  }
  const rangeY = (size: number): [number, number] => {
    'worklet'
    const free = height - full * size
    return free > 0 ? [free / 2, free / 2] : [free, 0]
  }
  const hold = (value: number, [low, high]: [number, number]) => {
    'worklet'
    return Math.max(low, Math.min(high, value))
  }
  const report = (next: boolean) => {
    setZoomed(next)
    onZoom(next)
  }
  const settle = (size: number) => {
    'worklet'
    settled.value = size
    scheduleOnRN(report, size > 1.02)
  }
  const stop = () => {
    'worklet'
    cancelAnimation(x)
    cancelAnimation(y)
  }

  const pinch = Gesture.Pinch()
    .onStart(() => {
      stop()
      start.value = { x: x.value, y: y.value, scale: scale.value }
    })
    .onUpdate(({ scale: by, focalX, focalY }) => {
      const next = Math.max(1, Math.min(MAX_SCALE, start.value.scale * by))
      const ratio = next / scale.value
      scale.value = next
      x.value = hold(focalX - (focalX - x.value) * ratio, rangeX(next))
      y.value = hold(focalY - (focalY - y.value) * ratio, rangeY(next))
    })
    .onEnd(() => settle(scale.value))
  let pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      stop()
      start.value = { x: x.value, y: y.value, scale: scale.value }
    })
    .onChange(({ changeX, changeY }) => {
      x.value = hold(x.value + changeX, rangeX(scale.value))
      y.value = hold(y.value + changeY, rangeY(scale.value))
    })
    .onEnd(({ velocityX, velocityY }) => {
      x.value = withDecay({ velocity: velocityX, clamp: rangeX(scale.value) })
      y.value = withDecay({ velocity: velocityY, clamp: rangeY(scale.value) })
    })
  // Chưa phóng to thì kéo ngang là lướt sang file khác.
  if (!zoomed) pan = pan.activeOffsetY([-8, 8]).failOffsetX([-16, 16])
  const tap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      stop()
      const next = scale.value > 1.05 ? 1 : TAP_SCALE
      const ratio = next / scale.value
      x.value = withTiming(hold(event.x - (event.x - x.value) * ratio, rangeX(next)), QUICK)
      y.value = withTiming(hold(event.y - (event.y - y.value) * ratio, rangeY(next)), QUICK)
      scale.value = withTiming(next, QUICK)
      settle(next)
    })

  const show = (first: number, last: number, size: number) => setSight({ first, last, scale: size })
  useAnimatedReaction(
    () => {
      const top = -y.value / scale.value
      const end = top + height / scale.value
      let first = 0
      while (first < tops.length - 2 && (tops[first + 1] ?? 0) <= top) first += 1
      let last = first
      while (last < tops.length - 2 && (tops[last + 1] ?? 0) < end) last += 1
      return { first, last, scale: settled.value }
    },
    (now, before) => {
      if (now.first === before?.first && now.last === before.last && now.scale === before.scale) {
        return
      }
      scheduleOnRN(show, now.first, now.last, now.scale)
    },
    [tops, height],
  )
  const moved = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: full * scale.value < height ? rangeY(scale.value)[0] : y.value },
      { scale: scale.value },
    ],
  }))
  return { gesture: Gesture.Simultaneous(pinch, pan, tap), moved, sight }
}
