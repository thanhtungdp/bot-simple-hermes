import { dayLabel } from '@simple/i18n'
import { type Ref, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Txt } from '../../ui/text'

const STAY_MS = 900

const useStyles = makeStyles((look) => ({
  day: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 3,
    backgroundColor: look.dock,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: look.line,
    boxShadow: look.shadow,
    pointerEvents: 'none',
  },
}))

export interface DayHandle {
  show: (at: string) => void
}

/** Ngày của tin trên cùng, nổi lên lúc đang cuộn rồi tự mờ đi. Có trạng thái riêng để danh sách không phải vẽ lại. */
export function DayFloat({ ref, top }: { ref: Ref<DayHandle>; top: number }) {
  const { locale } = useLocale()
  const styles = useStyles()
  const [label, setLabel] = useState('')
  const seen = useSharedValue(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const shown = useRef(false)
  useImperativeHandle(ref, () => ({
    show: (at) => {
      setLabel(dayLabel(at, locale))
      if (!shown.current) seen.value = withTiming(1, { duration: 140 })
      shown.current = true
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        shown.current = false
        seen.value = withTiming(0, { duration: 220 })
      }, STAY_MS)
    },
  }))
  const style = useAnimatedStyle(() => ({ opacity: seen.value }))
  return (
    <Animated.View style={[styles.day, { top }, style]} accessibilityElementsHidden>
      <Txt size={12} weight={600} tone="muted">
        {label}
      </Txt>
    </Animated.View>
  )
}
