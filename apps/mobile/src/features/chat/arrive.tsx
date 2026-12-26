import type { TimelineItem } from '@simple/chat-core'
import { type ReactNode, useMemo, useRef } from 'react'
import type { ViewStyle } from 'react-native'
import Animated, { Easing, FadeInDown } from 'react-native-reanimated'

/** Nhiều tin cùng lúc là vừa tải thêm hoặc vừa có mạng lại, không phải tin mới nhắn. */
const AT_ONCE = 3
const LIVE_MS = 600
const ENTER = FadeInDown.duration(220).easing(Easing.out(Easing.cubic))

/** Bot nói xong thì câu trả lời thay ngay chỗ phần đang gõ, nên không trượt vào lần nữa. */
const replaces = (item: TimelineItem, known: Set<string>) =>
  item.type === 'message' && item.message.runId !== null && known.has(item.message.runId)

/** Giờ xuất hiện của những tin tới sau lúc mở phòng, theo khóa của tin. */
export function useArrivals(items: TimelineItem[]): ReadonlyMap<string, number> {
  const known = useRef<Set<string>>(undefined)
  const times = useRef(new Map<string, number>())
  return useMemo(() => {
    const before = known.current
    if (before) {
      const from = items.findLastIndex((item) => before.has(item.key)) + 1
      const added = items.slice(from)
      if (from > 0 && added.length <= AT_ONCE) {
        for (const item of added)
          if (!replaces(item, before)) times.current.set(item.key, Date.now())
      }
    }
    known.current = new Set(items.map((item) => item.key))
    return new Map(times.current)
  }, [items])
}

/** Tin mới trượt nhẹ từ dưới lên. Chuyển động chạy trên luồng giao diện. */
export function Arrive(props: { at: number; style: ViewStyle[]; children: ReactNode }) {
  // Cuộn đi rồi cuộn lại thì ô được dựng lại, lúc đó tin không còn mới nữa.
  const entering = Date.now() - props.at < LIVE_MS ? ENTER : undefined
  return (
    <Animated.View {...(entering && { entering })} style={props.style}>
      {props.children}
    </Animated.View>
  )
}
